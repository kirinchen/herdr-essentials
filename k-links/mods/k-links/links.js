// k-links: which links and files a Claude Code conversation is about. SCRIPT runs on the machine the
// terminal is on (`node -e SCRIPT <base64 JSON>`, one line of JSON on stdout); the rest is for the
// panel. Tested in tests/k-links.test.js, SCRIPT with a made-up conversation.

/** Base64 of a job, for the command line (no quotes for any shell to trip on). Mods have no btoa. */
export function encodeJob(job) {
  const bytes = [];
  encodeURIComponent(JSON.stringify(job)).replace(/%(..)|(.)/g, (_, hex, c) => { bytes.push(hex ? parseInt(hex, 16) : c.charCodeAt(0)); return ""; });
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += abc[n >> 18] + abc[(n >> 12) & 63] + (i + 1 < bytes.length ? abc[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? abc[n & 63] : "=");
  }
  return out;
}

/** What the panel shows: `kind` "all" | "file" | "url", `tools`: also what was only in a tool's output. */
export function pick(items, { kind = "all", query = "", tools = false } = {}) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return once(items).filter((i) => (tools || i.from !== "tool") && (kind === "all" || i.kind === kind)
    && words.every((w) => `${i.at} ${i.title ?? ""} ${i.note ?? ""}`.toLowerCase().includes(w)));
}

/** What makes two addresses the same thing: a PR's pages and comments are one PR, a page's anchors one page. */
export function same(item) {
  if (item.kind === "file") return item.at;
  const pr = /^https?:\/\/[^/]+\/[^?#]+?\/(?:pull|issues|merge_requests)\/\d+(?=[/?#]|$)/i.exec(item.at);
  return (pr ? pr[0].toLowerCase() : item.at.replace(/#(?![/!]).*$/, "")).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

/** One row for each thing, the newest one. `items` come newest first. */
export function once(items) {
  const out = new Map();
  for (const i of items ?? []) {
    const key = same(i), had = out.get(key);
    if (!had) out.set(key, i);
    else if (!had.title && i.title) out.set(key, { ...had, title: i.title });
  }
  return [...out.values()];
}

/** What ✓ remembers: handed over again (later, or in other words) is a new stamp. */
export const stamp = (item) => (item.seen ? `${item.title ?? ""}|${item.note ?? ""}` : String(item.time));

/** "For you": the 👉 lines; a conversation without any: what the replies end on. `done`: { same: stamp }. */
export function forYou(list, done = {}) {
  const marks = list?.marks ?? [], from = marks.length ? "marks" : "replies";
  const all = once(marks.length ? marks : (list?.items ?? []).filter((i) => i.reply).map((i) => ({ ...i, time: i.reply })).sort((a, b) => b.time - a.time));
  const isDone = (i) => done[same(i)] === stamp(i);
  return { from, items: all.filter((i) => !isDone(i)), done: all.filter(isDone) };
}

/** Lines read off a screen have no time: when they were first seen here. Ones that scrolled away stay. */
export function keepSeen(was, marks, now) {
  const old = new Map((was ?? []).map((m) => [same(m), m]));
  const fresh = marks.map((m) => {
    const had = old.get(same(m));
    old.delete(same(m));
    return { ...m, seen: true, time: had && stamp(had) === stamp({ ...m, seen: true }) ? had.time : was ? now : 0 };
  });
  return [...fresh, ...old.values()].sort((a, b) => b.time - a.time).slice(0, 100);
}

/** The two lines of a row: { name, where }. A 👉 line has what to do there. */
export function describe(item) {
  if (item.note) return { name: item.title || describe({ ...item, note: null }).name, where: item.note };
  if (item.kind === "file") {
    const cut = Math.max(item.at.lastIndexOf("/"), item.at.lastIndexOf("\\"));
    return { name: item.at.slice(cut + 1), where: item.at.slice(0, Math.max(cut, 1)) };
  }
  const short = item.at.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  let plain = short;
  try { plain = decodeURI(short); } catch {}
  return item.title ? { name: item.title, where: plain } : { name: plain, where: /^http:/i.test(item.at) ? "http" : "https" };
}

export function ago(time, now) {
  const m = Math.floor((now - time) / 60000);
  return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

/** How a file opens: "app" (the system's program for it: only kinds that show something, never
 *  a program or a script) or "text" (the Files panel). */
export const opensIn = (path) => (/\.(png|jpe?g|gif|webp|bmp|pdf|mp4|mov|webm|mkv|mp3|wav|m4a|ogg|docx|xlsx|pptx)$/i.test(path) ? "app" : "text");

// Plain CommonJS without double quotes: it travels as one argument, on Windows too.
// Claude Code writes ~/.claude/sessions/<pid>.json for each one on screen (its session id), and the
// conversation as ~/.claude/projects/<folder>/<session id>.jsonl, one record per line, added at the end.
// That file can be hundreds of MB: what was found, and how far it was read, is kept in ~/.cache/k-links,
// and the next run reads only what came after.
export const SCRIPT = String.raw`
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const VERSION = 2, KEEP = { tool: 600, shell: 2000, said: 2000, edit: 2000 }, SHOW = 400;
const job = JSON.parse(Buffer.from(process.argv[1], 'base64').toString('utf8'));
const win = process.platform === 'win32', home = os.homedir();
const base = process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
const say = (o) => process.stdout.write(JSON.stringify(o) + '\n');
function session() {
  const dir = path.join(base, 'sessions'), top = Number(job.pid);
  const read = (pid) => { try { const s = JSON.parse(fs.readFileSync(path.join(dir, pid + '.json'), 'utf8')); return /^[0-9A-Za-z-]{8,64}$/.test(s.sessionId) ? s : null; } catch (e) { return null; } };
  if (!top || read(top)) return top ? read(top) : null;
  // Windows names the shell Claude Code was started from: look for the one below it.
  let pids = []; try { pids = fs.readdirSync(dir).map((f) => Number((/^(\d+)\.json$/.exec(f) || [])[1])).filter(Boolean); } catch (e) {}
  if (!pids.length) return null;
  const r = win ? cp.spawnSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | % { [string]$_.ProcessId + [char]32 + $_.ParentProcessId }'], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
    : cp.spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8', timeout: 15000 });
  const up = new Map(String(r.stdout || '').split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((l) => l.length === 2));
  const below = pids.filter((pid) => { let p = pid; for (let i = 0; i < 12 && up.has(p); i++) { p = up.get(p); if (p === top) return true; } return false; });
  return below.length === 1 ? read(below[0]) : null;
}
function transcript(id) {
  const root = path.join(base, 'projects');
  let best = null;
  for (const d of fs.readdirSync(root)) {
    const f = path.join(root, d, id + '.jsonl');
    try { const st = fs.statSync(f); if (!best || st.mtimeMs > best.at) best = { file: f, at: st.mtimeMs }; } catch (e) {}
  }
  return best && best.file;
}
const RANK = { tool: 0, shell: 1, said: 2, edit: 3 };
let found = new Map(), marks = new Map(), touched = null, last = null;
function add(kind, at, time, from, title) {
  if (!at || at.length > 1500) return;
  const key = kind + ' ' + at, was = found.get(key);
  if (touched) touched.add(key);
  const next = was || { kind: kind, at: at, time: 0, from: from, title: null };
  if (from === 'shell' && !next.shell) next.shell = time; // the first command that named it
  if (RANK[from] > RANK[next.from]) next.from = from;
  // When something was said counts, not when a tool happened to print it.
  if (RANK[from] >= RANK[next.from] || from !== 'tool') next.time = Math.max(next.time, time);
  if (title && title !== at) next.title = title.slice(0, 200);
  found.set(key, next);
}
const tidy = (u) => {
  u = u.replace(/[.,;:!?*_~]+$/, '');
  for (const p of ['()', '[]']) while (u.endsWith(p[1]) && u.split(p[1]).length > u.split(p[0]).length) u = u.slice(0, -1).replace(/[.,;:!?*_~]+$/, '');
  return u;
};
const good = (u) => { if (/[{}$]|\.\.\.|\u2026/.test(u)) return false; try { return /^https?:$/.test(new URL(u).protocol) && /^[\x21-\x7e]+$/.test(u.split('/')[2]); } catch (e) { return false; } };
const url = (u, time, from, title) => { u = tidy(u); if (good(u)) add('url', u, time, from, title); };
// A path as written -> the whole path, or null when it does not look like one.
function whole(p, cwd) {
  p = p.trim().replace(/^file:\/\/(?=\/)/, '').replace(/[?#].*$/, '').replace(/:\d+(?:[:-]\d+)*$/, '');
  if (!p || /[*<>|\x22\n{}$]/.test(p) || /^[a-z][a-z0-9+.-]+:\/\//i.test(p)) return null;
  if (/^~[\\/]/.test(p)) return path.join(home, p.slice(2));
  if (path.isAbsolute(p) && (!win || /^[A-Za-z]:[\\/]/.test(p))) return path.normalize(p);
  if (/\s/.test(p) || !cwd || !(/[\\/]/.test(p) || /[^.]\.[A-Za-z][A-Za-z0-9]{0,9}$/.test(p))) return null;
  return path.resolve(cwd, p);
}
function text(s, time, from, cwd) {
  if (!s) return;
  s = s.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, ' ');
  const file = (p) => { const f = from !== 'tool' && whole(p, cwd); if (f) add('file', f, time, from); };
  // [title](target): the target may have any letters in it; a bare link ends at the first CJK one.
  s = s.replace(/\[([^\]\n]{0,300})\]\(<?((?:[^()\s<>]|\([^()\s]*\))+)>?(?:\s+\x22[^\x22\n]*\x22)?\)/g, (all, title, to) => {
    title = title.replace(/[\x60*]/g, '').trim();
    if (/^https?:/i.test(to)) url(to, time, from, /^https?:/i.test(title) ? null : title);
    else { let p = to; try { p = decodeURIComponent(to); } catch (e) {} file(p); }
    return ' ';
  });
  // ...unless it starts a folder or file name of its own: https://host/docs/<CJK>.md, not https://host/<CJK>.
  s = s.replace(LINK, (u) => { url(u, time, from); return ' '; });
  if (from === 'tool') return;
  s = s.replace(/\x60([^\x60\n]{2,400})\x60/g, (all, p) => { file(p); return ' '; });
  s.replace(/(^|[\s(\[\x22'\u3000-\u303f\uff00-\uff20])((?:~?\/|[A-Za-z]:[\\/])[^\s\x22'<>|\u3000-\u303f\uff00-\uff20]{2,400})/g, (all, b, p) => { file(tidy(p)); return all; });
}
// A line that hands something over: <pointing hand> <what it is> - <what to do> <address or path>.
const MARK = /^[\s*_#|\u2022\u2502\u2726\u25cf\u23fa-]*(?:\d+[.)]\s+)?[*_]*\u{1f449}[\u{1f3fb}-\u{1f3ff}\ufe0f]?\s*(.+)$/u;
function mark(line, time, cwd) {
  const m = MARK.exec(line);
  if (!m) return;
  let kind = null, at = null;
  const take = (k, a) => { if (at || !a) return false; kind = k; at = a; return true; };
  const link = (u) => { u = tidy(u); return good(u) && take('url', u); };
  let rest = m[1].replace(/\[([^\]\n]{0,300})\]\(<?((?:[^()\s<>]|\([^()\s]*\))+)>?\)/g, (all, title, to) => {
    let p = to; try { p = decodeURIComponent(to); } catch (e) {}
    return (/^https?:/i.test(to) ? link(to) : take('file', whole(p, cwd))) ? title : all;
  });
  rest = rest.replace(LINK, (u) => (link(u) ? ' ' : u));
  rest = rest.replace(/\x60([^\x60]{2,600})\x60/g, (all, p) => (take('file', whole(p, cwd)) ? ' ' : all));
  rest = rest.replace(/(^|\s)((?:~?[\\/]|[A-Za-z]:[\\/])\S+)/g, (all, b, p) => (take('file', whole(tidy(p), cwd)) ? ' ' : all));
  if (!at) return;
  const said = rest.replace(/[\x60*]/g, '').replace(/<>|\(\s*\)/g, ' ').replace(/\s+/g, ' ').trim(), cut = /\s*(?:[\u2014\u2013]+|\s-+\s)\s*/.exec(said);
  const clean = (t) => t.replace(/^[\s:\uff1a,\uff0c\u2014\u2013\u2192-]+|[\s:\uff1a,\uff0c\u2014\u2013\u2192-]+$/g, '').slice(0, 200) || null;
  const key = kind + ' ' + at;
  marks.delete(key);
  marks.set(key, { kind: kind, at: at, title: clean(cut ? said.slice(0, cut.index) : said), note: cut ? clean(said.slice(cut.index + cut[0].length)) : null, time: time });
}
// The same lines off a terminal's screen and history, for every other program: a line that was too long
// for it goes on in the next one, addresses cut in the middle.
const wide = (s) => { let n = 0; for (const c of s) n += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u.test(c) ? 2 : 1; return n; };
function screen() {
  const r = cp.spawnSync('hc', ['read', job.terminal, '--lines', '3000', '--json'], { encoding: 'utf8', maxBuffer: 64e6, windowsHide: true, timeout: 20000 });
  if (r.status !== 0) throw new Error(String(r.error || r.stderr || 'hc ' + r.status));
  const rows = JSON.parse(r.stdout).text.split('\n').map((l) => l.replace(/[\s\u2502]+$/, '')), room = (job.cols || 80) - 3;
  for (let i = 0; i < rows.length; i++) {
    if (!MARK.test(rows[i])) continue;
    let s = rows[i], before = s;
    for (let j = i + 1; j < rows.length && j < i + 12; j++) {
      const next = rows[j].replace(/^[\s\u2502]+/, ''), word = next.split(/\s/)[0];
      if (!next || MARK.test(rows[j]) || /^[\u2500-\u259f]/.test(next)) break;
      if (wide(before) + 1 + wide(word) <= room) break; // it had room: the line ended there
      const open = /(?:https?:\/\/|(?:^|\s)(?:~?\/|[A-Za-z]:[\\/]))\S*$/i.test(s);
      if (open && !/^[\x21-\x7e]+$/.test(word)) break;
      s += (open ? '' : ' ') + next;
      before = rows[j];
    }
    mark(s, 0, job.cwd);
  }
}
// The files a command names. Only the ones changed since are shown (main): many agents write files this way.
function shell(command, time, cwd) {
  const cd = /(?:^|[;&\n])\s*cd\s+(?:--\s+)?[\x22']?([^\s;&|\x22']+)/.exec(command), into = cd && whole(cd[1].replace(/([^\\/])$/, '$1/'), cwd);
  for (const w of new Set(command.slice(0, 60000).split(/[\s\x22'\x60;|&<>()=,]+/))) {
    const f = w.length > 2 && w.length < 400 && whole(w, into || cwd);
    if (f && ![os.tmpdir(), path.join(base, 'projects')].some((d) => f.startsWith(d + path.sep)) && !/[\\/](?:node_modules|\.git)[\\/]/.test(f)) add('file', f, time, 'shell');
  }
}
const ASCII = '[^\\s<>\\x22\'\\x60|\\\\^\\u2018-\\u201f\\u2026\\u3000-\\u9fff\\uac00-\\ud7ff\\uf900-\\ufaff\\uff00-\\uffef]', CJK = '[\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7ff]';
const PART = ASCII.replace('[^', '[^/'), LINK = new RegExp('https?://' + PART + '+(?:/' + PART + '+)+/' + CJK + '(?:' + CJK + '|[\\w.%/#=&?~+-])*|https?://' + ASCII + '+', 'gi');
function reply() {
  if (last) for (const k of last.keys) { const i = found.get(k); if (i) i.reply = last.time; }
  last = null;
}
const plain = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b && b.type === 'text').map((b) => b.text).join('\n') : '');
function record(line, helper) {
  // Cheap look first: most lines have nothing in them, and some are megabytes (pictures).
  if (!/^\{/.test(line) || !/\x22type\x22:\x22(assistant|user|attachment)\x22/.test(line)) return;
  let d; try { d = JSON.parse(line); } catch (e) { return; }
  const time = Date.parse(d.timestamp) || 0, m = d.message || {};
  if (d.type === 'attachment') { const a = d.attachment || {}; if (!helper && a.type === 'queued_command') text(plain(a.prompt), time, 'said', d.cwd); return; }
  if (d.type !== 'assistant' && d.type !== 'user') return;
  const parts = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : Array.isArray(m.content) ? m.content : [];
  for (const b of parts) {
    if (!b) continue;
    if (b.type === 'text') {
      if (helper || d.isMeta || d.isCompactSummary || typeof b.text !== 'string') continue;
      // What the agent said last before the person's next message: its reply.
      if (d.type === 'user') reply(); else touched = new Set();
      text(b.text, time, 'said', d.cwd);
      if (d.type === 'user') continue;
      last = { keys: [...touched], time: time };
      touched = null;
      for (const l of b.text.replace(/^\s*(\x60{3,}|~{3,})[\s\S]*?(?:^\s*\1|(?![\s\S]))/gm, '').split('\n')) mark(l, time, d.cwd);
    }
    else if (b.type === 'tool_use' && /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(b.name)) { const p = b.input && (b.input.file_path || b.input.notebook_path); if (typeof p === 'string') { const f = whole(p, d.cwd); if (f) add('file', f, time, 'edit'); } }
    else if (b.type === 'tool_use' && /^(Bash|PowerShell)$/.test(b.name) && b.input && typeof b.input.command === 'string') shell(b.input.command, time, d.cwd);
    else if (b.type === 'tool_result' && !helper) text(plain(b.content).slice(0, 200000), time, 'tool', d.cwd);
  }
}
// Whole lines from byte (from) on; returns where the next run goes on.
function lines(file, from, each) {
  const fd = fs.openSync(file, 'r'), size = 4 << 20, buf = Buffer.alloc(size);
  let at = from, rest = [];
  try {
    for (;;) {
      const n = fs.readSync(fd, buf, 0, size, at + rest.reduce((s, b) => s + b.length, 0));
      if (!n) return at;
      let chunk = Buffer.from(buf.subarray(0, n));
      const end = chunk.lastIndexOf(10);
      if (end < 0) { rest.push(chunk); continue; }
      const done = Buffer.concat(rest.concat([chunk.subarray(0, end + 1)]));
      at += done.length;
      rest = [];
      for (const l of done.toString('utf8').split('\n')) if (l) each(l);
      // What follows the last line end is read again with the next piece.
    }
  } finally { fs.closeSync(fd); }
}
function main() {
  const s = job.pid ? session() : null;
  if (!s) {
    if (!job.terminal) return say({ none: true });
    screen();
    return say({ screen: true, items: [], marks: there([...marks.values()].reverse()) });
  }
  const file = transcript(s.sessionId);
  if (!file) return say({ session: s.sessionId, items: [], marks: [] });
  const cache = path.join(process.env.XDG_CACHE_HOME || path.join(home, '.cache'), 'k-links'), kept = path.join(cache, s.sessionId + '.json');
  let read = {};
  try { const k = JSON.parse(fs.readFileSync(kept, 'utf8')); if (k.version === VERSION && k.file === file) { read = k.read; found = new Map(k.items.map((i) => [i.kind + ' ' + i.at, i])); marks = new Map(k.marks.map((i) => [i.kind + ' ' + i.at, i])); last = k.last; } } catch (e) {}
  const files = [file], helpers = path.join(file.slice(0, -6), 'subagents');
  try { for (const f of fs.readdirSync(helpers)) if (f.endsWith('.jsonl')) files.push(path.join(helpers, f)); } catch (e) {}
  // Written over with something shorter: from the start again.
  if (files.some((f) => read[f] > fs.statSync(f).size)) { read = {}; found = new Map(); marks = new Map(); last = null; }
  let changed = false;
  for (const f of files) {
    const from = read[f] || 0, to = lines(f, from, (l) => record(l, f !== file));
    if (to !== from) { read[f] = to; changed = true; }
  }
  // The newest of each kind of source, counted apart: commands name far more files than anyone says.
  if (changed) for (const from of Object.keys(KEEP)) {
    const of = [...found].filter((e) => e[1].from === from);
    if (of.length > KEEP[from]) for (const e of of.sort((a, b) => b[1].time - a[1].time).slice(KEEP[from])) found.delete(e[0]);
  }
  marks = new Map([...marks].slice(-300));
  if (changed) try {
    fs.mkdirSync(cache, { recursive: true, mode: 0o700 });
    const tmp = kept + '.' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify({ version: VERSION, file: file, read: read, items: [...found.values()], marks: [...marks.values()], last: last }), { mode: 0o600 });
    fs.renameSync(tmp, kept);
    for (const f of fs.readdirSync(cache)) { const p = path.join(cache, f); if (Date.now() - fs.statSync(p).mtimeMs > 30 * 86400000) fs.unlinkSync(p); }
  } catch (e) {}
  reply(); // the one it ends on; the kept copy still waits for what comes
  // A file counts when it is there now, by when it was last changed; a link by when it was last said.
  const items = [];
  for (const i of found.values()) {
    if (i.kind === 'url') { items.push(i); continue; }
    try { const st = fs.statSync(i.at); const at = Math.round(st.mtimeMs), changed = i.shell && at >= i.shell - 1000;
      if (st.isFile() && (changed || i.from !== 'shell')) items.push({ kind: i.kind, at: i.at, title: i.title, from: changed ? 'edit' : i.from, time: at, reply: i.reply }); } catch (e) {}
  }
  items.sort((a, b) => b.time - a.time);
  const main = items.filter((i) => i.from !== 'tool').slice(0, SHOW), tools = items.filter((i) => i.from === 'tool').slice(0, SHOW / 2);
  say({ session: s.sessionId, items: main.concat(tools).sort((a, b) => b.time - a.time), marks: there([...marks.values()].sort((a, b) => b.time - a.time)) });
}
function there(list) { return list.filter((i) => { try { return i.kind === 'url' || fs.statSync(i.at).isFile(); } catch (e) { return false; } }); }
try { main(); } catch (e) { say({ error: String(e && e.message || e).slice(0, 400) }); }
`;

/** Runs here: brings a file of another machine into the temp folder and says where. The job: { on, path }. */
export const FETCH = String.raw`
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const job = JSON.parse(Buffer.from(process.argv[1], 'base64').toString('utf8'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'k-links-'));
const to = path.join(dir, job.path.split(/[\\/]/).pop().replace(/[<>:\x22|?*\x00-\x1f]/g, '_'));
const there = 'const f=require(\'fs\'),p=process.argv[1];if(f.statSync(p).size>50e6){console.error(\'over 50 MB\');process.exit(1)}process.stdout.write(f.readFileSync(p).toString(\'base64\'))';
const r = cp.spawnSync('hc', ['exec', '--on', job.on, '--timeout', '100', '--', 'node', '-e', there, job.path], { encoding: 'utf8', maxBuffer: 100e6, windowsHide: true, timeout: 110000 });
if (r.status === 0) fs.writeFileSync(to, Buffer.from(r.stdout, 'base64'));
process.stdout.write(JSON.stringify(r.status === 0 ? { path: to } : { error: String(r.error || r.stderr || 'hc ' + r.status).trim().slice(0, 300) }) + '\n');
`;

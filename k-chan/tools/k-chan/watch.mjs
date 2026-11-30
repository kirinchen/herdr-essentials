#!/usr/bin/env node
// k-chan watcher (herdr-essentials, Tide #300): a character on the desktop, in a k-float window,
// that follows the agents. It pops up, waves and speaks when an agent finishes (herdr-core status
// working/blocked → done) or enters one of the character's own states that pops up; click it to
// go to that terminal, type to it to send text there.
//
//   watch.mjs start            run in the background (no-op if one is running); prints started|running
//   watch.mjs run              run here, in the foreground
//   watch.mjs stop             stop the background one
//   watch.mjs show [NAME [ADDRESS]]   pop up once as if NAME had just finished (to try it; no terminal)
//   watch.mjs states           the states this character has (what an agent may say)
//   watch.mjs state NAME [--line TEXT] [--terminal T]   put this terminal in one of them for a while
//   watch.mjs state --clear [--terminal T]               back to following herdr-core
//
// The terminal is $HC_TERMINAL_ID (set in every herdr-core terminal) unless --terminal is given.
// An agent's state lasts until herdr-core's status for it changes, or 10 minutes
// (config.overrideMinutes) without being said again.
//
// Works from files only, like k-float: the window is <App home>/data/k-float/windows/k-chan.json.
// Its own files are under <App home>/data/k-chan/:
//   config.json   { "character": "<id>", "voice": { "volume": 0.8, "when": "all" | "mute" },
//                   "window": { "opacity": 0.85, "behindOpacity": 0.35, "hoverOpacity": 1 },
//                   "overrideMinutes": 10 }
//   characters/<id>/character.json (+ voice and animation files)   see doc/k-chan-design.md
//   requests/<terminal>.json   what `state` asked for, until the watcher picks it up
//   place.json    where the window was last put
//   watch.pid, watch.log
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawn, execFile } from "node:child_process";
import * as L from "./lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app");
const D = path.join(HOME, "data", "k-chan");
const REQ = path.join(D, "requests");
const FD = path.join(HOME, "data", "k-float");
const SPEC = path.join(FD, "windows", "k-chan.json");
const EVENTS = path.join(FD, "events", "k-chan.jsonl");
const EXE = process.platform === "win32" ? "k-float.exe" : "k-float";
const KFLOAT = process.env.K_CHAN_KFLOAT || path.join(HOME, "tools", "k-float", "target", "release", EXE);
const HC = process.env.K_CHAN_HC || "hc";
const APP = process.env.K_CHAN_APP || "herdr-app";
const POLL = Number(process.env.K_CHAN_POLL) || 15000;   // fallback re-read when no events arrive

// Children don't inherit the session they were started from (CLAUDE.md: hc in scripts).
const ENV = { ...process.env };
delete ENV.TMUX; delete ENV.CLAUDECODE;

const log = (...a) => console.log(new Date().toISOString(), ...a);
const readJSON = (p, dflt = null) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return dflt; } };
function writeJSON(p, v) {                                  // whole file at once: the reader never sees half of it
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + ".tmp" + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2));
  fs.renameSync(tmp, p);
}
const run = (cmd, args) => new Promise((res) => execFile(cmd, args, { env: ENV, timeout: 15000, maxBuffer: 64 << 20, windowsHide: true },
  (err, stdout, stderr) => res({ ok: !err, stdout: String(stdout || ""), stderr: String(stderr || err?.message || "") })));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const safeName = (s) => String(s).replace(/[^\w.-]/g, "_");

// ---------------------------------------------------------------- the character and settings
function config() { return readJSON(path.join(D, "config.json"), {}) || {}; }
function character(cfg) {
  if (!cfg.character) return { dir: null, def: null };
  const dir = path.join(D, "characters", String(cfg.character).replace(/[^\w.-]/g, ""));
  return { dir, def: readJSON(path.join(dir, "character.json")) };
}
const ttlOf = (cfg) => (Number(cfg.overrideMinutes) > 0 ? cfg.overrideMinutes * 60000 : L.OVERRIDE_MS);
const MIME = {
  ".ogg": "audio/ogg", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4",
  ".webp": "image/webp", ".png": "image/png", ".gif": "image/gif",
};
const MAX_FILE = 4 << 20;
function fileURL(dir, rel) {                                 // a data: URL, since the page has no file access
  if (!dir || !rel) return null;
  const p = path.resolve(dir, rel);
  if (!p.startsWith(path.resolve(dir) + path.sep)) return null;
  try {
    const buf = fs.readFileSync(p);
    if (buf.length > MAX_FILE) { log("file too big (>4 MB):", p); return null; }
    return `data:${MIME[path.extname(p).toLowerCase()] || "application/octet-stream"};base64,${buf.toString("base64")}`;
  } catch { log("file missing:", p); return null; }
}
function animData(dir, def, state) {                         // the state's animation, with its file inlined
  const a = L.animOf(state, def);
  const src = a && fileURL(dir, a.file);
  return src ? { ...a, file: undefined, src } : null;
}

// ---------------------------------------------------------------- the window
let shown = null;                                            // address the window is about, or null
let seq = 0;                                                 // changes when the window pops up again
const queue = [];                                            // other finished terminals not looked at yet

async function screenSize() {
  if (process.platform !== "linux") return null;
  const r = await run("xdpyinfo", []);
  const m = r.ok && /dimensions:\s+(\d+)x(\d+)/.exec(r.stdout);
  if (!m) return null;
  // k-float places windows in logical pixels: divide by the desktop's scale (Xft.dpi 192 = 2×).
  const x = await run("xrdb", ["-query"]);
  const dpi = x.ok && /Xft\.dpi:\s*([\d.]+)/.exec(x.stdout);
  const scale = Number(process.env.GDK_SCALE) || (dpi ? Math.max(1, Math.round(+dpi[1] / 96)) : 1);
  return { width: Math.floor(+m[1] / scale), height: Math.floor(+m[2] / scale) };
}

/**
 * Shows terminal t in state `to` (it was in `from`). `reopen`: pop up, wave and speak; otherwise
 * only change what the open window shows (nothing happens when it is closed).
 */
async function show(t, from, to, { reopen = true, line = null } = {}) {
  const old = readJSON(SPEC);
  if (!reopen && !old) return;
  const name = L.labelOf(t);
  const cfg = config();
  const { dir, def } = character(cfg);
  const muted = cfg.voice?.when === "mute";
  const others = queue.filter((a) => a !== t.address);
  const tr = L.transitionFor(def, from, to);
  if (reopen) seq = Date.now();
  const data = {
    seq, state: to, name, address: t.address,
    line: line || L.pickLine(to, name, def),
    more: to === "done" && others.length ? `還有 ${others.length} 個也做完了` : "",
    voice: muted || !reopen ? null : fileURL(dir, L.pickVoice(to, def)),
    anim: animData(dir, def, to),
    via: tr ? { state: tr.via, exitAfter: tr.exitAfter, anim: animData(dir, def, tr.via) } : null,
    volume: Number.isFinite(cfg.voice?.volume) ? cfg.voice.volume : 0.8,
    muted,
  };
  const place = old ? null : readJSON(path.join(D, "place.json")) || L.cornerPlace(await screenSize());
  const html = fs.readFileSync(path.join(HERE, "page.html"), "utf8");
  writeJSON(SPEC, L.nextSpec(old, { html, data, place, look: cfg.window || {}, reopen }));
  shown = t.address;
  if (reopen) {
    const r = await run(KFLOAT, ["start", FD]);
    if (!r.ok) log("k-float start failed:", r.stderr.trim(), "(is the helper built? ./install.sh)");
  }
  log(reopen ? "show" : "update", t.address, name, `${from} → ${to}`);
}

function dismiss() {
  shown = null;
  try { fs.unlinkSync(SPEC); } catch {}
}

// ---------------------------------------------------------------- what you did in the window
let evOffset = 0;
function readEvents() {
  let st; try { st = fs.statSync(EVENTS); } catch { evOffset = 0; return []; }
  if (st.size < evOffset) evOffset = 0;                      // the helper started a new file
  if (st.size === evOffset) return [];
  const fd = fs.openSync(EVENTS, "r");
  const buf = Buffer.alloc(st.size - evOffset);
  fs.readSync(fd, buf, 0, buf.length, evOffset); fs.closeSync(fd);
  const text = buf.toString("utf8");
  const end = text.lastIndexOf("\n");
  if (end < 0) return [];
  evOffset += Buffer.byteLength(text.slice(0, end + 1));
  return text.slice(0, end).split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

async function onEvent(e) {
  if (e.type === "moved" || e.type === "collapsed" || e.type === "expanded") {
    if (Number.isFinite(e.x) && Number.isFinite(e.y)) writeJSON(path.join(D, "place.json"), { x: e.x, y: e.y });
  } else if (e.type === "closed") {
    shown = null;
  } else if (e.type === "message" && e.data) {
    const m = e.data;
    if (m.act === "go" && m.address) {
      const r = await run(APP, ["do", "agent.focus", "--terminal", m.address]);
      if (!r.ok) log("agent.focus failed:", r.stderr.trim());
      dismiss();
    } else if (m.act === "send" && m.address && m.text) {
      const r = await run(HC, ["send", m.address, String(m.text)]);
      if (!r.ok) log("hc send failed:", r.stderr.trim());
    } else if (m.act === "close") {
      dismiss();
    } else if (m.act === "mute") {
      const cfg = config();
      cfg.voice = { ...(cfg.voice || {}), when: m.on ? "mute" : "all" };
      writeJSON(path.join(D, "config.json"), cfg);
    }
  }
}

// ---------------------------------------------------------------- the states
let prev = null;                                             // address → herdr-core status
const terms = new Map();                                     // address → its entry in hc ls
const eff = new Map();                                       // address → the state it shows
const overrides = new Map();                                 // address → { state, line, t } an agent said

/** Recomputes every terminal's state and acts on the ones that changed (one run at a time). */
let chain = Promise.resolve();
const evaluate = () => (chain = chain.then(evaluateNow, evaluateNow));
async function evaluateNow() {
  if (!prev) return;
  const cfg = config();
  const { def } = character(cfg);
  const ttl = ttlOf(cfg), now = Date.now();
  for (const [a, o] of overrides) if (now - o.t >= ttl || !prev.has(a)) overrides.delete(a);
  for (const a of [...eff.keys()]) if (!prev.has(a)) eff.delete(a);
  for (const [a, h] of prev) {
    const to = L.effectiveState(def, h, overrides.get(a), now, ttl);
    const from = eff.get(a);
    eff.set(a, to);
    if (from === undefined || from === to) continue;         // first sight only seeds
    const line = overrides.get(a)?.state === to ? overrides.get(a).line : null;
    if (L.popsUp(def, from, to)) await show(terms.get(a), from, to, { line });
    else if (shown === a) await show(terms.get(a), from, to, { reopen: false, line });
  }
}

/** Picks up what agents asked for with `watch.mjs state`; true when something changed. */
function readRequests() {
  let names; try { names = fs.readdirSync(REQ).filter((f) => f.endsWith(".json")); } catch { return false; }
  let changed = false;
  for (const f of names) {
    const p = path.join(REQ, f);
    const r = readJSON(p);
    try { fs.unlinkSync(p); } catch {}
    if (!r?.terminal) continue;
    if (r.clear) overrides.delete(r.terminal);
    else if (r.state) overrides.set(r.terminal, { state: String(r.state), line: r.line ? String(r.line).slice(0, 200) : null, t: Date.now() });
    changed = true;
    log("state", r.terminal, r.clear ? "(clear)" : r.state);
  }
  return changed;
}

// ---------------------------------------------------------------- watching herdr-core
let busy = false, again = false;
async function refresh() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    const r = await run(HC, ["ls", "--json"]);
    if (!r.ok) { log("hc ls failed:", r.stderr.trim()); return; }
    let list; try { list = JSON.parse(r.stdout); } catch { return; }
    if (!Array.isArray(list)) list = list.terminals || [];
    const { next, changes } = L.diffStatus(prev, list);
    prev = next;
    for (const t of list) terms.set(t.address, t);
    for (const c of changes) {
      overrides.delete(c.address);                           // herdr-core moved on: the agent's own state is over
      if (L.isFinish(c)) {
        if (!queue.includes(c.address)) queue.push(c.address);
      } else if (L.isSeen(c)) {
        const i = queue.indexOf(c.address);
        if (i >= 0) queue.splice(i, 1);
        if (shown === c.address) dismiss();                  // you went and looked: no need to wave any more
      }
    }
    await evaluate();
  } finally {
    busy = false;
    if (again) { again = false; setTimeout(refresh, 200); }
  }
}

function follow() {                                          // hc events: any change → re-read the list
  const p = spawn(HC, ["events", "--json"], { env: ENV, stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
  let timer = null;
  p.stdout.on("data", () => { clearTimeout(timer); timer = setTimeout(refresh, 300); });
  p.on("exit", () => { log("hc events ended; again in 5 s"); setTimeout(follow, 5000); });
}

async function main() {
  fs.mkdirSync(D, { recursive: true });
  fs.writeFileSync(path.join(D, "watch.pid"), String(process.pid));
  try { evOffset = fs.statSync(EVENTS).size; } catch {}
  log("k-chan watching", HOME);
  await refresh();                                           // seeds: what is already done stays quiet
  follow();
  setInterval(refresh, POLL);
  let ticking = false;
  setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      for (const e of readEvents()) await onEvent(e);
      const ttl = ttlOf(config()), now = Date.now();
      const expired = [...overrides.values()].some((o) => now - o.t >= ttl);
      if (readRequests() || expired) await evaluate();
    } finally { ticking = false; }
  }, 400);
}

// ---------------------------------------------------------------- commands
function opts(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--clear") o.clear = true;
    else if (a === "--line" || a === "--terminal") o[a.slice(2)] = args[++i];
    else o._.push(a);
  }
  return o;
}

const [cmd, ...rest] = process.argv.slice(2);
const PID = path.join(D, "watch.pid");
const watching = () => { const pid = Number(readJSON(PID)); return pid && alive(pid) ? pid : 0; };
if (cmd === "run") {
  await main();
} else if (cmd === "start") {
  if (watching()) { console.log("running"); process.exit(0); }
  fs.mkdirSync(D, { recursive: true });
  const out = fs.openSync(path.join(D, "watch.log"), "a");
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "run"], { env: ENV, detached: true, stdio: ["ignore", out, out], windowsHide: true });
  child.unref();
  console.log("started");
} else if (cmd === "stop") {
  const pid = watching();
  if (pid) { process.kill(pid); console.log("stopped"); } else console.log("not running");
  try { fs.unlinkSync(PID); } catch {}
} else if (cmd === "show") {
  const name = rest[0] || "my-app";
  await show({ address: rest[1] || "t0", name }, "working", "done");
  console.log("shown");
} else if (cmd === "states") {
  const { def } = character(config());
  for (const [k, v] of Object.entries(L.statesOf(def))) {
    console.log(`${k}${v.builtin ? " (herdr)" : ""}${v.popup ? " [pops up]" : ""} — ${v.describe || ""}`);
  }
} else if (cmd === "state") {
  const o = opts(rest);
  const terminal = o.terminal || process.env.HC_TERMINAL_ID;
  if (!terminal) { console.error("k-chan: which terminal? Run this inside a herdr-core terminal, or add --terminal T"); process.exit(2); }
  const name = o._[0];
  if (!o.clear) {
    if (!name) { console.error("usage: watch.mjs state NAME [--line TEXT] | state --clear"); process.exit(2); }
    const { def } = character(config());
    const c = L.checkState(def, name);
    if (!c.ok) { console.error(`k-chan: this character has no state "${name}". It has: ${c.names.join(", ")}`); process.exit(1); }
  }
  writeJSON(path.join(REQ, safeName(terminal) + ".json"), o.clear ? { terminal, clear: true } : { terminal, state: name, line: o.line || null });
  console.log(`k-chan: ${terminal} → ${o.clear ? "(follows herdr-core again)" : name}${watching() ? "" : "  (the watcher is not running; it takes effect once it starts)"}`);
} else {
  console.error("usage: watch.mjs start|run|stop|show [NAME [ADDRESS]]|states|state NAME [--line TEXT] [--terminal T]|state --clear");
  process.exit(2);
}

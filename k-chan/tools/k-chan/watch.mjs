#!/usr/bin/env node
// k-chan watcher (herdr-essentials, Tide #300): a character on the desktop, in a k-float window,
// that follows the agents. It pops up, waves and speaks when an agent finishes (herdr-core status
// working/blocked → done) or enters one of the character's own states that pops up; click it to
// go to that terminal, type to it to send text there.
//
//   watch.mjs start            run in the background (no-op if one is running); prints started|running
//   watch.mjs run              run here, in the foreground
//   watch.mjs stop             stop the background one
//   watch.mjs show [NAME [ADDRESS]] [--space ID]   pop up once as if NAME had just finished (to try it; no terminal)
//   watch.mjs states           the states this character has (what an agent may say)
//   watch.mjs state NAME [--line TEXT] [--voice FILE] [--terminal T]   put this terminal in one of them for a while
//   watch.mjs state --clear [--terminal T]               back to following herdr-core
//   watch.mjs enable|disable --space ID [--name NAME] [--path FOLDER]   Chan on / off for a Space
//   watch.mjs config [--space ID [--name NAME] [--path FOLDER]]         open the config window
//   watch.mjs spaces           the Spaces k-chan knows (JSON)
//   watch.mjs get [--space ID]                  this folder's Space: look and states (JSON)
//   watch.mjs characters       the characters installed (characters/<id>/)
//   watch.mjs add-character FOLDER [--id ID] [--use [--space ID]]   check a pack an agent made, install it, put it on
//   watch.mjs set [--space ID] [--character ID|none] [--background #hex] [--bg-opacity 0-100] [--char-opacity 10-100] [--fade-behind on|off]
//   watch.mjs set-state NAME [--space ID] [--describe T] [--popup on|off] [--notify on|off] [--lines "a\nb"]
//                       [--anim FILE [--frames N] [--fps N]] [--voice FILE] [--unset anim|voice] [--remove]
//                              change them (what the config window does; the k-chan skill tells agents how)
//
// Off by default: only terminals in a Space with Chan on (the Space folder holds their cwd) are
// watched. k-spaces' Space menu runs enable / disable / config; so does right-clicking the character.
//
// The terminal is $HC_TERMINAL_ID (set in every herdr-core terminal) unless --terminal is given.
// An agent's state lasts until herdr-core's status for it changes, or 10 minutes
// (config.overrideMinutes) without being said again.
//
// Works from files only, like k-float: one character window per Space, <App home>/data/k-float/
// windows/k-chan-w-<space>.json (at most config.window.max open, 3 by default; the oldest goes).
// Its own files are under <App home>/data/k-chan/:
//   config.json   { "character": "<id>", "voice": { "volume": 0.8, "when": "all" | "mute" },
//                   "window": { "opacity": 1, "behindOpacity": 0.35, "hoverOpacity": 1 },   (the whole window)
//                   "overrideMinutes": 10 }
//   characters/<id>/character.json (+ voice and animation files)   see doc/k-chan-design.md
//   requests/<terminal>.json   what `state` asked for, until the watcher picks it up
//   places/<space>.json   where that Space's window was last put
//   watch.pid, watch.log
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawn, execFile } from "node:child_process";
import crypto from "node:crypto";
import * as L from "./lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
// App home: --home (the k-spaces menu passes appHome()), else $HERDR_APP_HOME, else the default one.
const ARGV = process.argv.slice(2);
const homeAt = ARGV.indexOf("--home");
const HOME_ARG = homeAt >= 0 ? ARGV.splice(homeAt, 2)[1] : null;
const HOME = path.resolve(HOME_ARG || process.env.HERDR_APP_HOME ||
  path.join(process.platform !== "win32" && process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "herdr-app"));
const D = path.join(HOME, "data", "k-chan");
const REQ = path.join(D, "requests");
const FD = path.join(HOME, "data", "k-float");
const specOf = (name) => path.join(FD, "windows", name + ".json");
const eventsOf = (name) => path.join(FD, "events", name + ".jsonl");
const placeOf = (key) => path.join(D, "places", L.windowName(key) + ".json");
const CONF = path.join(FD, "windows", "k-chan-config.json");     // the config window
const CONF_EVENTS = path.join(FD, "events", "k-chan-config.jsonl");
const PREVIEW = "preview";                                       // the address a preview shows as
const EXE = process.platform === "win32" ? "k-float.exe" : "k-float";
const KFLOAT = process.env.K_CHAN_KFLOAT || path.join(HOME, "tools", "k-float", "target", "release", EXE);
const HC = process.env.K_CHAN_HC || "hc";
const LENS = path.join(HOME, "tools", "k-lens", "lens.mjs");    // k-lens: 🔍 on the character
const APP = process.env.K_CHAN_APP || "herdr-app";
// See-through where the page paints nothing (background and character apart). WebKitGTK piles a
// half-clear page up to solid where it repaints, so on Linux the whole window fades instead
// (K_CHAN_TRANSPARENT=1 / 0 to force).
const ALPHA = process.env.K_CHAN_TRANSPARENT ? process.env.K_CHAN_TRANSPARENT === "1" : process.platform !== "linux";
const POLL = Number(process.env.K_CHAN_POLL) || 15000;   // fallback re-read when no events arrive

// Children don't inherit the session they were started from (CLAUDE.md: hc in scripts).
const ENV = { ...process.env, HERDR_APP_HOME: HOME };      // the background watcher keeps this App home
delete ENV.TMUX; delete ENV.CLAUDECODE;

const log = (...a) => console.log(new Date().toISOString(), ...a);
const readJSON = (p, dflt = null) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return dflt; } };
function writeJSON(p, v) {                                  // whole file at once: the reader never sees half of it
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + ".tmp" + process.pid;
  const text = JSON.stringify(v, null, 2);
  fs.writeFileSync(tmp, text);
  // Windows refuses the rename (EPERM / EBUSY) while k-float has the file open: wait a little and
  // try again, then write it in place rather than let the watcher die.
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, p); return; } catch (e) {
      if (!["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e;
      if (i >= 8) break;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * (i + 1));
    }
  }
  try { fs.writeFileSync(p, text); } catch (e) { log("write failed", p, e.code || e.message); }
  try { fs.unlinkSync(tmp); } catch {}
}
const run = (cmd, args) => new Promise((res) => execFile(cmd, args, { env: ENV, timeout: 15000, maxBuffer: 64 << 20, windowsHide: true },
  (err, stdout, stderr) => res({ ok: !err, stdout: String(stdout || ""), stderr: String(stderr || err?.message || "") })));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const safeName = (s) => String(s).replace(/[^\w.-]/g, "_");

// ---------------------------------------------------------------- the character and settings
function config() { return readJSON(path.join(D, "config.json"), {}) || {}; }
// The character, first found of: the Space's repo (<folder>/.k-chan/character.json; a Space on another
// machine: the copy syncRepoChars keeps in repo-cache/), the Space's `character`, config `character`.
const REPO_CACHE = path.join(D, "repo-cache");
const remoteOf = new Map();                                  // Space id → its machine (seen in hc ls)
function repoDir(cfg, spaceId) {
  const sp = spaceId ? cfg.spaces?.[spaceId] : null;
  if (!sp?.path) return null;
  // Another machine's Space: the copy. A command run by itself (show, config, get) hasn't seen hc ls,
  // so it doesn't know which Spaces are remote: no folder here → the copy, if there is one.
  const cache = path.join(REPO_CACHE, safeName(spaceId)), local = path.join(sp.path, ".k-chan");
  const has = (d) => fs.existsSync(path.join(d, "character.json"));
  if (remoteOf.has(spaceId)) return has(cache) ? cache : null;
  return has(local) ? local : has(cache) ? cache : null;
}
function character(cfg, spaceId = null) {
  const repo = repoDir(cfg, spaceId);
  const def = repo && readJSON(path.join(repo, "character.json"));
  if (def) return { dir: repo, def, from: "repo" };
  const id = L.charId(spaceId && cfg.spaces?.[spaceId]?.character) || L.charId(cfg.character);
  if (!id) return { dir: null, def: null, from: null };
  const dir = path.join(D, "characters", id);
  return { dir, def: readJSON(path.join(dir, "character.json")), from: id };
}
/** The characters in App home (characters/<id>/character.json), for the config window's list. */
function characterIds() {
  let names = []; try { names = fs.readdirSync(path.join(D, "characters")); } catch {}
  return names.filter((n) => L.charId(n) && fs.existsSync(path.join(D, "characters", n, "character.json"))).sort();
}

// A Space on another machine: its repo's .k-chan/ is copied into repo-cache/<space>/ through
// `hc exec --on <machine> -- node -e …` (bytes, which hc file read won't carry), at most once a minute;
// only when character.json or a file's size / time changed.
const REMOTE_READ = `const fs=require("fs"),p=require("path"),d=p.join(process.argv[1],".k-chan"),full=process.argv[2]==="1";
let o={files:{}};try{o.json=fs.readFileSync(p.join(d,"character.json"),"utf8")}catch(e){console.log("{}");process.exit(0)}
let n=0;const walk=r=>{for(const x of fs.readdirSync(p.join(d,r))){const rel=r?r+"/"+x:x,f=p.join(d,rel),s=fs.statSync(f);
if(s.isDirectory()){if(rel.split("/").length<4)walk(rel)}else if(rel!=="character.json"&&s.size<=4194304&&n++<300)o.files[rel]=full?fs.readFileSync(f).toString("base64"):s.size+":"+Math.round(s.mtimeMs)}};
walk("");console.log(JSON.stringify(o))`;
// An agent's short reply ("slug"): the k-chan plugin's Stop hook (slug.mjs) or `watch.mjs say` keeps
// it in <App home>/data/k-chan/slugs/<terminal>.json on the agent's machine; another machine's is read
// over hc exec. Each one is shown once, within 15 minutes.
const REMOTE_SLUG = `const fs=require("fs"),p=require("path"),os=require("os");const h=process.env.HERDR_APP_HOME||p.join(os.homedir(),".config","herdr-app");
try{process.stdout.write(fs.readFileSync(p.join(h,"data","k-chan","slugs",process.argv[1]+".json"),"utf8"))}catch(e){}`;
const slugShown = new Map();                                 // address → the t of the slug last shown
async function slugFor(address) {
  let s = null;
  if (address.includes("/")) {
    const [machine, id] = [address.slice(0, address.indexOf("/")), address.slice(address.indexOf("/") + 1)];
    const r = await run(HC, ["exec", "--on", machine, "--", "node", "-e", REMOTE_SLUG, safeName(id)]);
    try { s = r.ok && r.stdout.trim() ? JSON.parse(r.stdout) : null; } catch {}
  } else s = readJSON(path.join(D, "slugs", safeName(address) + ".json"));
  if (!s || typeof s.line !== "string" || !s.line.trim() || !Number.isFinite(s.t)) return null;
  if (Date.now() - s.t > 15 * 60000 || (slugShown.get(address) || 0) >= s.t) return null;
  slugShown.set(address, s.t);
  return { line: s.line.trim().slice(0, 80), t: s.t };
}
// The slug said out loud: the agent's machine makes it (slug.mjs, config voice.slugTts) a few seconds
// after the reply; the character, already showing the line, says it once the file is there.
const REMOTE_FILE = `const fs=require("fs"),p=require("path"),os=require("os");const h=process.env.HERDR_APP_HOME||p.join(os.homedir(),".config","herdr-app");
try{process.stdout.write(fs.readFileSync(p.join(h,"data","k-chan","slugs",p.basename(process.argv[1]))).toString("base64"))}catch(e){}`;
async function sayLater(address, key, slug) {
  const remote = address.includes("/"), machine = remote ? address.slice(0, address.indexOf("/")) : null;
  const id = safeName(remote ? address.slice(address.indexOf("/") + 1) : address);
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    if (winOf(key)?.shown !== address || config().voice?.when === "mute") return;
    let s = null;
    if (remote) {
      const r = await run(HC, ["exec", "--on", machine, "--", "node", "-e", REMOTE_SLUG, id]);
      try { s = r.ok && r.stdout.trim() ? JSON.parse(r.stdout) : null; } catch {}
    } else s = readJSON(path.join(D, "slugs", id + ".json"));
    if (!s || s.t !== slug.t) return;                         // a newer reply came meanwhile
    if (!s.audio || !/^[\w.-]+\.(wav|mp3|ogg)$/.test(s.audio)) continue;
    const dir = path.join(D, "tts"), out = path.join(dir, "slug-" + safeName(address) + "-" + s.t + path.extname(s.audio));
    fs.mkdirSync(dir, { recursive: true });
    if (remote) {
      const r = await run(HC, ["exec", "--on", machine, "--", "node", "-e", REMOTE_FILE, s.audio]);
      if (!r.ok || !r.stdout.trim()) { log("slug voice: could not fetch", address, s.audio); return; }
      fs.writeFileSync(out, Buffer.from(r.stdout.trim(), "base64"));
    } else fs.copyFileSync(path.join(D, "slugs", s.audio), out);
    const voice = fileURL(dir, path.basename(out));
    if (voice && patchSpec(key, (sp) => { sp.data.speakNow = { n: ++notes, voice }; })) log("slug voice", address);
    return;
  }
}
const repoSynced = new Map();                                // Space id → when it was last checked
async function syncRepoChars() {
  const cfg = config(), now = Date.now();
  for (const [id, machine] of remoteOf) {
    const sp = cfg.spaces?.[id];
    if (!sp?.enabled || !sp.path || now - (repoSynced.get(id) || 0) < 60000) continue;
    repoSynced.set(id, now);
    const read = async (full) => {
      const r = await run(HC, ["exec", "--on", machine, "--", "node", "-e", REMOTE_READ, sp.path, full ? "1" : "0"]);
      try { return r.ok ? JSON.parse(r.stdout) : null; } catch { return null; }
    };
    const dir = path.join(REPO_CACHE, safeName(id));
    const head = await read(false);
    if (!head) continue;                                       // unreachable: keep what we have
    if (!head.json) { fs.rmSync(dir, { recursive: true, force: true }); continue; }
    const sig = JSON.stringify(head);
    if (fs.existsSync(path.join(dir, ".sig")) && fs.readFileSync(path.join(dir, ".sig"), "utf8") === sig) continue;
    const all = await read(true);
    if (!all?.json) continue;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (const [rel, b64] of Object.entries(all.files || {})) {
      const safe = L.safeRel(rel);
      if (!safe || typeof b64 !== "string") continue;
      fs.mkdirSync(path.dirname(path.join(dir, safe)), { recursive: true });
      fs.writeFileSync(path.join(dir, safe), Buffer.from(b64, "base64"));
    }
    fs.writeFileSync(path.join(dir, "character.json"), all.json);
    fs.writeFileSync(path.join(dir, ".sig"), sig);
    log("repo character", sp.name || id, "from", machine);
  }
}
const WIN = process.platform === "win32";
const spaceDir = (id) => path.join(D, "spaces", safeName(id));
/** What a Space shows: its own states over the character's (L.lookFor), plus its settings. */
function lookOf(cfg, spaceId) {
  const { dir, def, from } = character(cfg, spaceId);
  const sp = spaceId ? cfg.spaces?.[spaceId] || null : null;
  return { dir, sp, from, def: L.lookFor(def, dir, sp, spaceId ? spaceDir(spaceId) : null) };
}
const ttlOf = (cfg) => (Number(cfg.overrideMinutes) > 0 ? cfg.overrideMinutes * 60000 : L.OVERRIDE_MS);
const MIME = {
  ".ogg": "audio/ogg", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4",
  ".webp": "image/webp", ".png": "image/png", ".gif": "image/gif", ".svg": "image/svg+xml",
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
// What the character says out loud: an agent's own file (`state … --voice`), else the state's voice
// files, else a text-to-speech command (config.json voice.tts: { command: [prog, …args with {text} /
// {out}], ext: "mp3" }, cached under tts/), else null (the page babbles).
async function voiceFor(cfg, def, state, text, agentVoice, recorded) {
  if (agentVoice) { const v = fileURL(path.dirname(agentVoice), path.basename(agentVoice)); if (v) return v; }
  const own = recorded === undefined ? null : fileURL(def?.states?.[state]?._dirs?.voice, recorded);
  if (own) return own;
  const tts = cfg.voice?.tts;
  if (!tts?.command) return null;
  const dir = path.join(D, "tts");
  const ext = /^[a-z0-9]{2,4}$/.test(tts.ext || "") ? tts.ext : "mp3";
  const out = path.join(dir, crypto.createHash("sha1").update(JSON.stringify([tts.command, text])).digest("hex").slice(0, 20) + "." + ext);
  if (!fs.existsSync(out)) {
    const args = L.ttsArgs(tts.command, text, out);
    if (!args) { log("voice.tts.command: expected [program, ...arguments] with {text} and {out}"); return null; }
    fs.mkdirSync(dir, { recursive: true });
    const r = await run(args[0], args.slice(1));
    if (!r.ok || !fs.existsSync(out)) { log("tts failed:", r.stderr.trim().slice(0, 200)); return null; }
  }
  return fileURL(dir, path.basename(out));
}
// Everything a state can say, line i with voice file i (when they pair up): for drag and pet.
function saysOf(def, state, muted) {
  const st = def?.states?.[state];
  const lines = Array.isArray(st?.lines) ? st.lines : [], voice = Array.isArray(st?.voice) ? st.voice : [];
  return lines.slice(0, 8).map((line, i) => ({ line: String(line),
    voice: muted || voice.length !== lines.length ? null : fileURL(st._dirs?.voice, voice[i]) }));
}
function animData(def, state) {                              // the state's animation, with its file inlined
  const a = L.animOf(state, def);
  const src = a && fileURL(def?.states?.[state]?._dirs?.anim, a.file);
  return src ? { ...a, file: undefined, src } : null;
}

// ---------------------------------------------------------------- the window
// Open character windows, by Space (null: no Space): { key, name, shown (address), previewing, seq, at }.
const wins = new Map();
const queue = [];                                            // finished terminals not looked at yet
const winOf = (key) => wins.get(key ?? null);
const shownIn = (address) => [...wins.values()].find((w) => w.shown === address);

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
async function show(t, from, to, { reopen = true, line = null, voice = null, moving, goto = null, trip = true } = {}) {
  const key = t._space ?? null;
  const wname = L.windowName(key);
  const SPEC = specOf(wname);
  const old = readJSON(SPEC);
  if (!reopen && !old) return;
  const name = L.labelOf(t);
  const cfg = config();
  if (reopen && !old) {                                      // a new window: keep under the limit
    const max = Number(cfg.window?.max) || 3;
    for (const k of L.overLimit([...wins.values()].filter((w) => w.key !== key), max)) dismiss(k);
  }
  let w = winOf(key);
  if (!w) {                                                  // its events start from now, not from an older window's
    w = { key, name: wname, shown: null, previewing: false, seq: 0, at: 0 };
    try { evOffset[eventsOf(wname)] = fs.statSync(eventsOf(wname)).size; } catch { evOffset[eventsOf(wname)] = 0; }
  }
  wins.set(key, w);
  const { sp, def } = lookOf(cfg, t._space);
  const muted = cfg.voice?.when === "mute";
  const others = queue.filter((a) => a !== t.address && terms.get(a)?._space === t._space);
  const tr = L.transitionFor(def, from, to);
  if (reopen) { w.seq = Date.now(); w.at = w.seq; }
  const seq = w.seq;
  // the walk's and the terminal's later updates in the same state keep the line it popped up with
  if (!line && !reopen && w.said?.seq === seq && w.said.state === to) line = w.said.line;
  const spLook = L.lookOfSpace(sp);
  if (moving === undefined) moving = w.trip && w.trip.phase !== "stay" ? w.trip.dir : null;   // still walking
  // The agent's own words have no recording: TTS or babble. Else a line and, when recorded, its file.
  // A character whose voice files are sounds, not words (`"sounds": true`, the cat) says any line with one.
  const saying = line ? { line, voice: def?.sounds ? L.pickVoice(to, def) ?? undefined : undefined } : L.pickSaying(to, name, def);
  const said = saying.line;
  if (reopen) w.said = { seq, state: to, line: said };
  const data = {
    seq, state: to, name, address: t.address, lens: fs.existsSync(LENS), lensing: lensing === key,
    line: said,
    more: to === "done" && others.length ? `還有 ${others.length} 個也做完了` : "",
    voice: muted || !reopen ? null : await voiceFor(cfg, def, to, said, voice, saying.voice),
    anim: animData(def, to),
    via: tr ? { state: tr.via, exitAfter: tr.exitAfter, anim: animData(def, tr.via) } : null,
    bg: L.rgbaOf(spLook.background, ALPHA ? spLook.bgOpacity : 1),   // the Space's background, half clear
    transparent: ALPHA,
    charOpacity: spLook.charOpacity,
    volume: Number.isFinite(cfg.voice?.volume) ? cfg.voice.volume : 0.8,
    muted,
    drag: animData(def, "drag"),                             // while you drag the window
    dragSays: saysOf(def, "drag", muted),                    // …and what it says when picked up
    // reactions, when the character has those states: pet (the mouse rests on it, ✋), eat (🐟), poke (a click), hunt (🔍)
    acts: Object.fromEntries(["pet", "eat", "poke", "hunt"].map((k) => [k, { anim: animData(def, k), says: saysOf(def, k, muted) }])
      .filter(([, a]) => a.anim || a.says.length)),
    // looking at the mouse while idle: the character's look-left / -right / -up / -down, if it has them
    look: Object.fromEntries(["left", "right", "up", "down"].map((k) => [k, animData(def, "look-" + k)]).filter(([, a]) => a)),
    // walking: the move anim; a character without one hops along in the state's own
    moving: moving ? (animData(def, "move") ? { anim: animData(def, "move"), mirror: moving === "left" }
      : { anim: animData(def, to), mirror: false, hop: true }) : null,
  };
  data.xp = def?.levels ? xpView(key) : null;
  const size = L.winSize(def);
  data.charH = L.CHAR_H + size.height - L.WIN.height;          // a taller window: all of it for the character
  const place = old ? null : readJSON(placeOf(key)) || L.stackPlace(L.cornerPlace(await screenSize(), size.width, size.height),
    [...wins.values()].filter((o) => o.key !== key).map((o) => readJSON(specOf(o.name))), size.width, size.height);
  const html = fs.readFileSync(path.join(HERE, "page.html"), "utf8");
  const look = { ...(cfg.window || {}), ...(ALPHA ? {} : { opacity: Math.max(0.1, spLook.bgOpacity) }),
    behindOpacity: spLook.fadeBehind ? cfg.window?.behindOpacity ?? L.BEHIND_OPACITY : null };
  const spec = L.nextSpec(old, { html, data, place, look, reopen, transparent: ALPHA, size });
  if (goto) Object.assign(spec, { x: goto.x, y: goto.y, glideMs: goto.ms });   // k-float slides there
  else delete spec.glideMs;
  writeJSON(SPEC, spec);
  w.shown = t.address;
  w.previewing = t.address === PREVIEW;
  if (reopen) {
    const r = await run(KFLOAT, ["start", FD]);
    if (!r.ok) log("k-float start failed:", r.stderr.trim(), "(is the helper built? ./install.sh)");
  }
  log(reopen ? "show" : goto ? "walk" : "update", t.address, name, `${from} → ${to}`);
  if (reopen && trip && DAEMON && L.isNotify(def, to)) startTrip(w, t, to, spec, !old);
  return spec;
}

// ---------------------------------------------------------------- notifying: walk out, stay, walk back
// A notify state (done / blocked by default) sends the window from its place to where you'll see it
// (config.notify.place: "top" | "center"), keeps it there config.notify.seconds (6), then shows idle
// and walks back. k-float slides the window (glideMs) and says `arrived`; walking plays the "move" state.
let DAEMON = false;                                          // only the running watcher walks (it hears `arrived`)
function cancelTrip(w) {
  if (w?.trip?.timer) clearTimeout(w.trip.timer);
  if (w) w.trip = null;
}
function startTrip(w, t, state, spec, fresh) {
  const home = w.trip?.home || (Number.isFinite(spec.x) && Number.isFinite(spec.y) ? { x: spec.x, y: spec.y } : null);
  cancelTrip(w);
  w.trip = { phase: "wait", t, state, home, spot: null, dir: null, timer: null };
  // A new window first opens where it lives (and a k-float just started has yet to write
  // screens.json): give it a moment before walking off.
  w.trip.timer = setTimeout(() => {
    const tr = w.trip;
    if (!tr || tr.phase !== "wait") return;
    const size = L.winSize(lookOf(config(), t._space).def);
    tr.spot = L.notifySpot(readJSON(path.join(FD, "screens.json")), home, config().notify?.place, size.width, size.height);
    const ms = L.travelMs(home, tr.spot);
    log("notify", t.address, state, home ? `${home.x},${home.y}` : "-", tr.spot ? `→ ${tr.spot.x},${tr.spot.y}` : "(no screens)", ms ? `${ms} ms` : "stays");
    if (!ms) { w.trip = null; return; }                      // no place known, or already there
    walk(w, "out", state, tr.spot, ms, L.facing(home, tr.spot));
  }, fresh ? 1200 : 0);
}
async function walk(w, phase, state, to, ms, dir) {
  const tr = w.trip;
  if (!tr) return;
  Object.assign(tr, { phase, dir });
  await show(tr.t, state, state, { reopen: false, moving: dir, goto: { ...to, ms }, trip: false });
  clearTimeout(tr.timer);
  tr.timer = setTimeout(() => arrived(w), ms + 1500);         // in case `arrived` never comes
}
async function arrived(w) {
  const tr = w?.trip;
  if (!tr) return;
  clearTimeout(tr.timer);
  if (tr.phase === "out") {
    tr.phase = "stay"; tr.dir = null;
    await show(tr.t, tr.state, tr.state, { reopen: false, moving: null, trip: false });
    const secs = Number(config().notify?.seconds) || 6;
    tr.timer = setTimeout(() => walk(w, "back", "idle", tr.home, L.travelMs(tr.spot, tr.home), L.facing(tr.spot, tr.home)), secs * 1000);
  } else if (tr.phase === "back") {
    w.trip = null;
    await show(tr.t, "idle", "idle", { reopen: false, moving: null, trip: false });
  }
}

function dismiss(key) {
  const w = winOf(key);
  cancelTrip(w);
  wins.delete(key ?? null);
  try { fs.unlinkSync(specOf(w?.name || L.windowName(key))); } catch {}
}

// ---------------------------------------------------------------- what you did in the window
const evOffset = {};                                         // events file → how far it was read
function readEvents(file) {
  let st; try { st = fs.statSync(file); } catch { evOffset[file] = 0; return []; }
  const at = evOffset[file] ?? 0;
  if (st.size < at) evOffset[file] = 0;                      // the helper started a new file
  if (st.size === (evOffset[file] ?? 0)) return [];
  const from = evOffset[file] ?? 0;
  const fd = fs.openSync(file, "r");
  const buf = Buffer.alloc(st.size - from);
  fs.readSync(fd, buf, 0, buf.length, from); fs.closeSync(fd);
  const text = buf.toString("utf8");
  const end = text.lastIndexOf("\n");
  if (end < 0) return [];
  evOffset[file] = from + Buffer.byteLength(text.slice(0, end + 1));
  return text.slice(0, end).split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

async function onEvent(key, e) {
  if (e.type === "arrived") {
    await arrived(winOf(key));
  } else if (e.type === "moved" || e.type === "collapsed" || e.type === "expanded") {
    if (e.type === "moved") cancelTrip(winOf(key));          // the person put it somewhere: stay there
    if (Number.isFinite(e.x) && Number.isFinite(e.y)) {
      fs.mkdirSync(path.join(D, "places"), { recursive: true });
      writeJSON(placeOf(key), { x: e.x, y: e.y });
    }
  } else if (e.type === "closed") {
    cancelTrip(winOf(key));
    wins.delete(key);
  } else if (e.type === "message" && e.data) {
    const m = e.data;
    if (m.act === "go" && m.address === PREVIEW) {
      dismiss(key);
    } else if (m.act === "go" && m.address) {
      // Herdr shows that agent and comes to the front; the character stays (– hides it)
      const r = await run(APP, ["do", "agent.focus", "--terminal", m.address]);
      if (!r.ok) log("agent.focus failed:", r.stderr.trim());
      await appToFront();
    } else if (m.act === "send" && m.address && m.text) {
      const r = await run(HC, ["send", m.address, String(m.text)]);
      if (!r.ok) log("hc send failed:", r.stderr.trim());
    } else if (m.act === "lens" && m.address) {
      lens(key, m.address);
    } else if (m.act === "close") {
      dismiss(key);
    } else if (m.act === "config") {
      await openConfig(terms.get(m.address)?._space || null);
    } else if (m.act === "xp" && (m.kind === "eat" || m.kind === "pet")) {
      gainXp(key, m.kind);
    } else if (m.act === "mute") {
      const cfg = config();
      cfg.voice = { ...(cfg.voice || {}), when: m.on ? "mute" : "all" };
      writeJSON(path.join(D, "config.json"), cfg);
    }
  }
}

// Herdr's window to the front (agent.focus only changes what it shows). Windows: the page gave up
// the foreground first (float.yieldFocus), so this may take it. Elsewhere the desktop does it.
const PS_FRONT = [
  "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class W {",
  "[DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(IntPtr h);",
  "[DllImport(\"user32.dll\")] public static extern bool ShowWindow(IntPtr h, int c);",
  "[DllImport(\"user32.dll\")] public static extern bool IsIconic(IntPtr h); }'",
  "; $p = Get-Process herdr-app -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1",
  "; if ($p) { $h = $p.MainWindowHandle; if ([W]::IsIconic($h)) { [W]::ShowWindow($h, 9) | Out-Null }; [W]::SetForegroundWindow($h) | Out-Null }",
].join(" ");
async function appToFront() {
  if (!WIN) return;
  const r = await run("powershell.exe", ["-NoProfile", "-Command", PS_FRONT]);
  if (!r.ok) log("bringing Herdr to the front failed:", r.stderr.trim().slice(0, 200));
}

// Levels: experience per Space (its window's key), kept in levels.json. A gain shows in the open
// window (data.xp.gain: "+10 對話", and the level-up when it is one).
const LEVELS = path.join(D, "levels.json");
const xpView = (key) => { const s = readJSON(LEVELS, {})?.[String(key)] || {}, v = L.addXp(s, 0); return { level: v.level, xp: v.xp, need: L.needFor(v.level) }; };
const xpLast = new Map();                                    // key:kind → when it last gave (pets and fish don't farm)
function gainXp(key, kind) {
  const { def } = lookOf(config(), key);
  if (!def?.levels || !L.XP[kind]) return;
  const cool = { pet: 8000, eat: 4000 }[kind] || 0, k = String(key) + ":" + kind, now = Date.now();
  if (cool && now - (xpLast.get(k) || 0) < cool) return;
  xpLast.set(k, now);
  const all = readJSON(LEVELS, {}) || {}, v = L.addXp(all[String(key)], L.XP[kind]);
  all[String(key)] = { level: v.level, xp: v.xp };
  writeJSON(LEVELS, all);
  log("xp", key, kind, "+" + L.XP[kind], `Lv.${v.level} ${v.xp}/${L.needFor(v.level)}`, v.up ? "LEVEL UP" : "");
  patchSpec(key, (s) => { s.data.xp = { level: v.level, xp: v.xp, need: L.needFor(v.level),
    gain: { n: ++notes, amount: L.XP[kind], why: L.XP_WHY[kind], up: v.up } }; });
}
// commit / merge: each Space's repo HEAD (another machine's over hc exec), checked every 20 s.
const heads = new Map();
async function checkHeads() {
  const cfg = config();
  for (const [id, sp] of Object.entries(cfg.spaces || {})) {
    if (!sp?.enabled || !sp.path || !lookOf(cfg, id).def?.levels) continue;
    const machine = remoteOf.get(id);
    const args = ["-C", sp.path, "log", "-1", "--format=%H %P"];
    const r = machine ? await run(HC, ["exec", "--on", machine, "--", "git", ...args]) : await run("git", args);
    const line = r.ok ? r.stdout.trim().split("\n").pop() : "";
    if (!/^[0-9a-f]{7,}/.test(line)) continue;
    const [head, ...parents] = line.split(/\s+/);
    const was = heads.get(id);
    heads.set(id, head);
    if (was && was !== head) gainXp(id, parents.length > 1 ? "merge" : "commit");
  }
}

// 🔍: k-lens captures part of the screen. Meanwhile the character stays over its mask (k-float
// `raise`), hunting. The PNG's path (copied over first for a terminal on another machine) is pasted
// into that terminal, no Enter, the way the k-lens mod does: the clipboard, then terminal.paste.
let lensing = null, notes = 0;                               // the key of the window whose 🔍 is capturing
function patchSpec(key, change) {
  const p = specOf(winOf(key)?.name || L.windowName(key)), spec = readJSON(p);
  if (!spec?.data) return false;                             // the window went meanwhile
  change(spec); writeJSON(p, spec); return true;
}
function setClipboard(text) {
  const [cmd, args] = WIN ? ["powershell.exe", ["-NoProfile", "-Command", "$input | Set-Clipboard"]]
    : process.env.WAYLAND_DISPLAY ? ["wl-copy", []] : ["xclip", ["-selection", "clipboard"]];
  return new Promise((res) => {
    const c = spawn(cmd, args, { env: ENV, windowsHide: true, stdio: ["pipe", "ignore", "ignore"] });
    c.on("error", () => res(false)); c.on("close", (code) => res(code === 0));
    c.stdin.end(text);
  });
}
function lens(key, address) {
  if (lensing !== null || !fs.existsSync(LENS)) return;
  lensing = key;
  patchSpec(key, (s) => { s.data.lensing = true; });
  // k-lens opens its window a moment later: come up over it then (no focus: Esc still reaches k-lens)
  const raises = [500, 1100, 2000, 3500].map((ms) => setTimeout(() => patchSpec(key, (s) => { s.raise = (s.raise || 0) + 1; }), ms));
  const say = (text) => patchSpec(key, (s) => { s.data.lensing = false; s.data.note = { n: ++notes, text }; });
  execFile(process.execPath, [LENS, "capture", "--home", HOME], { env: ENV, timeout: 600000, windowsHide: true }, async (err, stdout, stderr) => {
    lensing = null;
    raises.forEach(clearTimeout);
    patchSpec(key, (s) => { s.data.lensing = false; });
    let file = String(stdout || "").trim().split(/\r?\n/).pop();
    if (err || !file) { if (err?.code !== 1) log("k-lens:", String(stderr || err?.message || "").trim().slice(0, 300)); return; }
    let windows = WIN;
    if (address.includes("/")) {                             // another machine: hc put lands a copy there
      const r = await run(HC, ["put", address, file, "--json"]);
      if (!r.ok) { log("hc put failed:", r.stderr.trim()); return; }
      let p = r.stdout.trim();
      try { const j = JSON.parse(p); p = j.path ?? j.landed ?? j.file ?? Object.values(j).find((v) => typeof v === "string") ?? p; } catch {}
      file = p; windows = /^[A-Za-z]:\\/.test(p);
    }
    const q = /^[\w.\/@%+=:,~\\-]+$/.test(file) ? file : windows ? `"${file}"` : `'${file.replace(/'/g, "'\\''")}'`;
    const pasted = await setClipboard(q + " ") && (await run(APP, ["do", "pane.focus", "--terminal", address])).ok
      && (await run(APP, ["do", "terminal.paste"])).ok;
    if (!pasted) log("k-lens: couldn't paste into", address, "-", q);
    say(pasted ? "截好了，貼進 terminal 了，補一句問題送出吧!" : "截好了:" + q);
  });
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
  const ttl = ttlOf(cfg), now = Date.now();
  for (const [a, o] of overrides) if (now - o.t >= ttl || !prev.has(a)) overrides.delete(a);
  for (const a of [...eff.keys()]) if (!prev.has(a)) eff.delete(a);
  for (const [a, h] of prev) {
    const { def } = lookOf(cfg, terms.get(a)?._space);
    const to = L.effectiveState(def, h, overrides.get(a), now, ttl);
    const from = eff.get(a);
    eff.set(a, to);
    if (from === undefined || from === to) continue;         // first sight only seeds
    const mine = overrides.get(a)?.state === to ? overrides.get(a) : null;   // what the agent said with it
    let line = mine?.line || null, voice = mine?.voice || null;
    if (L.popsUp(def, from, to)) {
      const slug = !line && to === "done" ? await slugFor(a) : null;   // the agent's short reply over the stock line
      if (slug) line = slug.line;
      await show(terms.get(a), from, to, { line, voice });
      if (slug && !voice) sayLater(a, terms.get(a)?._space ?? null, slug);
    }
    else if (shownIn(a)) await show(terms.get(a), from, to, { reopen: false, line });
    if (to === "done") gainXp(terms.get(a)?._space ?? null, "talk");   // a reply done: a talk
  }
}

/**
 * Picks up what was asked with `watch.mjs state` (an agent's state) and `config` / `enable`
 * (open the config window, re-read the Spaces). Returns { changed, ui: [requests for the window] }.
 */
function readRequests() {
  let names; try { names = fs.readdirSync(REQ).filter((f) => f.endsWith(".json")); } catch { return { changed: false, ui: [] }; }
  let changed = false;
  const ui = [];
  for (const f of names) {
    const p = path.join(REQ, f);
    const r = readJSON(p);
    try { fs.unlinkSync(p); } catch {}
    if (r?.ui) { ui.push(r); continue; }
    if (!r?.terminal) continue;
    if (r.clear) overrides.delete(r.terminal);
    else if (r.state) overrides.set(r.terminal, { state: String(r.state), line: r.line ? String(r.line).slice(0, 200) : null,
      voice: typeof r.voice === "string" && r.voice.startsWith(path.join(D, "agent-voice") + path.sep) ? r.voice : null, t: Date.now() });
    changed = true;
    log("state", r.terminal, r.clear ? "(clear)" : r.state);
  }
  return { changed, ui };
}

// `watch.mjs show` while the watcher runs: the watcher opens it, so clicks, typing and 🔍 are heard.
// It uses one of the Space's real terminals (an agent first) unless an address was given.
async function showAsked(u) {
  if (!terms.size) await refresh();
  const mine = [...terms.values()].filter((t) => t._space === (u.space || null));
  const pick = mine.find((t) => t.agent && t.agent !== "bash" && !/sh(\.exe)?$|pwsh|powershell/i.test(t.agent)) || mine[0];
  const address = u.address || pick?.address || "t0";
  const t = terms.get(address) || { address, _space: u.space || null };
  const who = { ...t, name: u.name || t.name || config().spaces?.[u.space]?.name || "my-app", _space: u.space || t._space };
  // --here: called back (the Space menu's Show Chan): where it was, in the agent's state now, no walk
  if (u.here) { const now = eff.get(address) || "idle"; await show(who, now, now, { trip: false }); }
  else await show(who, "working", "done");
}

// ---------------------------------------------------------------- the config window
// One k-float window (config.html) per App home, for one Space at a time: on/off, background,
// opacity (background and character), and the states (animation, voice, lines; add your own). Opened from k-spaces' Space menu
// (`watch.mjs config --space ID`) or by right-clicking the character.
let confSpace = null;
const STATE_NAME = /^[\w-]{1,40}$/;
const UPLOAD = { anim: [".webp", ".png", ".gif"], voice: [".ogg", ".wav", ".mp3", ".m4a"] };

function configData(spaceId) {
  const cfg = config();
  const { sp, def } = lookOf(cfg, spaceId);
  const own = sp?.states || {};
  const base = character(cfg, spaceId).def;
  const from = character(cfg, spaceId).from;
  const states = Object.entries(L.statesOf(def)).map(([name, v]) => {
    const a = L.animOf(name, def);
    return {
      name, builtin: !!v.builtin, describe: v.describe || "", popup: !!v.popup, notify: !!v.notify,
      anim: a ? { file: path.basename(a.file), frames: a.frames || 1, fps: a.fps || 12 } : null,
      voice: Array.isArray(v.voice) && v.voice.length ? path.basename(String(v.voice[0])) : null,
      lines: Array.isArray(v.lines) ? v.lines.join("\n") : "",
      own: Object.hasOwn(own, name), character: Object.hasOwn(base?.states || {}, name),
    };
  });
  return {
    seq: Date.now(), space: spaceId,
    spaces: Object.entries(cfg.spaces || {}).map(([id, x]) => ({ id, name: x.name || id, path: x.path || "", enabled: !!x.enabled })),
    cfg: sp ? { enabled: !!sp.enabled, ...L.lookOfSpace(sp) } : null,
    states, character: cfg.character || null,
    // which character this Space shows: "repo" (its folder's .k-chan/, can't be changed here), or an id
    from, chosen: L.charId(sp?.character) || "", characters: characterIds(),
  };
}

async function openConfig(spaceId, { raise = true, note = null } = {}) {
  const cfg = config();
  if (!spaceId || !cfg.spaces?.[spaceId]) spaceId = Object.keys(cfg.spaces || {})[0] || null;
  confSpace = spaceId;
  const old = readJSON(CONF);
  if (!raise && !old) return;
  const spec = { ...(old || {}), title: "k-chan config", html: fs.readFileSync(path.join(HERE, "config.html"), "utf8"),
    data: { ...configData(spaceId), note }, topmost: true, frame: true, collapsed: false, minimized: false, focus: raise };
  if (!old) { spec.width = 440; spec.height = 640; }
  writeJSON(CONF, spec);
  if (raise) {
    const r = await run(KFLOAT, ["start", FD]);
    if (!r.ok) log("k-float start failed:", r.stderr.trim());
  }
}

function saveSpace(id, change) {
  const cfg = config();
  const sp = cfg.spaces?.[id];
  if (!sp) return false;
  change(sp);
  writeJSON(path.join(D, "config.json"), cfg);
  return true;
}

/** After a Space's settings changed: the config window and an open character window show them. */
async function settingsChanged(id) {
  await openConfig(id, { raise: false });
  const w = winOf(id);
  const t = w?.shown && w.shown !== PREVIEW ? terms.get(w.shown) : null;
  if (t) await show(t, eff.get(w.shown), eff.get(w.shown), { reopen: false });
  refresh();
}

/**
 * Applies one change to a Space's settings (from the config window, or `watch.mjs set` /
 * `set-state`): save, file (a data: URL), unset. Returns an error text, or null when done.
 */
function applyConfig(m) {
  const id = m.space;
  if (!id || !config().spaces?.[id]) return "k-chan doesn't know this Space";
  if (m.act === "save") {
    saveSpace(id, (sp) => {
      if (typeof m.enabled === "boolean") sp.enabled = m.enabled;
      if (typeof m.fadeBehind === "boolean") sp.fadeBehind = m.fadeBehind;
      if (typeof m.character === "string") { if (L.charId(m.character)) sp.character = m.character; else delete sp.character; }
      const color = L.colorOf(m.background);
      if (color) sp.background = color;
      if (Number.isFinite(m.bgOpacity)) { sp.bgOpacity = Math.min(1, Math.max(0, m.bgOpacity)); delete sp.opacity; }
      if (Number.isFinite(m.charOpacity)) sp.charOpacity = Math.min(1, Math.max(0.1, m.charOpacity));
      sp.states = sp.states || {};
      for (const [name, st] of Object.entries(m.states || {})) {
        if (!STATE_NAME.test(name) || !st || typeof st !== "object") continue;
        const cur = { ...(sp.states[name] || {}) };
        if (typeof st.describe === "string") cur.describe = st.describe.slice(0, 200);
        if (typeof st.popup === "boolean") cur.popup = st.popup;
        if (typeof st.notify === "boolean") cur.notify = st.notify;
        if (typeof st.lines === "string") {
          const lines = st.lines.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20).map((l) => l.slice(0, 200));
          if (lines.length) cur.lines = lines; else delete cur.lines;
        }
        if (cur.anim && typeof cur.anim === "object") {
          if (Number.isFinite(st.frames) && st.frames >= 1) cur.anim.frames = Math.floor(st.frames);
          if (Number.isFinite(st.fps) && st.fps > 0) cur.anim.fps = st.fps;
        }
        sp.states[name] = cur;
      }
      for (const name of Array.isArray(m.remove) ? m.remove : []) delete sp.states[name];
    });
    log("config saved", id);
    return null;
  }
  if (m.act === "file" && UPLOAD[m.kind] && STATE_NAME.test(m.state || "")) {
    const ext = path.extname(String(m.name || "")).toLowerCase();
    const hit = /^data:[^;,]*;base64,(.*)$/s.exec(String(m.data || ""));
    if (!UPLOAD[m.kind].includes(ext) || !hit) { log("upload refused:", m.kind, m.name); return `${m.kind} takes ${UPLOAD[m.kind].join(" ")}`; }
    const buf = Buffer.from(hit[1], "base64");
    if (buf.length > MAX_FILE) { log("upload too big (>4 MB):", m.name); return "file too big (4 MB at most)"; }
    const file = `${m.kind}-${m.state}${ext}`;
    fs.mkdirSync(spaceDir(id), { recursive: true });
    fs.writeFileSync(path.join(spaceDir(id), file), buf);
    saveSpace(id, (sp) => {
      sp.states = sp.states || {};
      const cur = { ...(sp.states[m.state] || {}) };
      if (m.kind === "anim") {
        const old = cur.anim && typeof cur.anim === "object" ? cur.anim : {};
        cur.anim = { file, frames: Number.isFinite(m.frames) && m.frames >= 1 ? Math.floor(m.frames) : old.frames || 1, fps: Number.isFinite(m.fps) && m.fps > 0 ? m.fps : old.fps || 12 };
      } else cur.voice = [file];
      sp.states[m.state] = cur;
    });
    log("upload", id, file, buf.length);
    return null;
  }
  if (m.act === "unset" && UPLOAD[m.kind] && STATE_NAME.test(m.state || "")) {
    saveSpace(id, (sp) => { if (sp.states?.[m.state]) delete sp.states[m.state][m.kind]; });
    return null;
  }
  return "nothing to do";
}

/** What `machine` calls this computer (in its `hc machine ls`), or null. */
async function nameHere(machine) {
  const r = await run(HC, ["exec", "--on", machine, "--", "hc", "machine", "ls", "--json"]);
  let list; try { list = JSON.parse(r.stdout).machines; } catch { return null; }
  const host = os.hostname().trim().toLowerCase();
  return (list || []).find((m) => String(m?.host ?? "").trim().toLowerCase() === host)?.name || null;
}

/** The Space's agent to hand a request to: a terminal running an agent in it, idle / done first. */
async function agentOfSpace(id) {
  const r = await run(HC, ["ls", "--json"]);
  let list; try { list = JSON.parse(r.stdout); } catch { return null; }
  if (!Array.isArray(list)) list = list.terminals || [];
  const all = Object.fromEntries(Object.entries(config().spaces || {}).map(([k, v]) => [k, { ...v, enabled: true }]));
  const mine = list.filter((t) => (!t.state || t.state === "live") && t.agent && L.spaceOf(t, all, WIN) === id);
  const rank = (t) => ({ idle: 0, done: 1, working: 2, blocked: 3 })[L.statusOf(t)] ?? 4;
  return mine.sort((a, b) => rank(a) - rank(b))[0] || null;
}

async function onConfigEvent(e) {
  if (e.type === "closed") { confSpace = null; return; }
  if (e.type !== "message" || !e.data) return;
  const m = e.data, id = m.space;
  if (m.act === "pick") return openConfig(id, { raise: false });
  if (m.act === "close") { try { fs.unlinkSync(CONF); } catch {} confSpace = null; return; }
  if (!id || !config().spaces?.[id]) return;
  if (["save", "file", "unset"].includes(m.act)) {
    const err = applyConfig(m);
    await openConfig(id, { raise: false, note: err ? "沒存到:" + err : null });
    if (!err) await settingsChanged(id);
  } else if (m.act === "ask" && typeof m.text === "string" && m.text.trim()) {
    // Hand the request to the Space's own agent, as if typed in its terminal (k-chan skill: set / set-state).
    const t = await agentOfSpace(id);
    let note;
    // An agent on another machine changes this one's settings through `hc exec --on <this machine>`.
    const remote = t?.address.includes("/") ? t.address.split("/")[0] : null;
    const via = remote ? await nameHere(remote) : null;
    if (!t) note = "這個 Space 沒有在跑的 agent:先在這個 Space 開一個(例如 Claude Code)再試";
    else if (remote && !via) note = `${remote} 不認得這台(它的 hc machine ls 沒有這台):請直接在這個視窗改`;
    else {
      const w = `${via ? `hc exec --on ${via} -- ` : ""}node ${JSON.stringify(path.join(HERE, "watch.mjs"))}`;
      const sp = ` --space ${JSON.stringify(id)}`;
      const msg = `[k-chan 設定] 使用者在 Chan config 視窗請你幫這個 Space 設定 k-chan:${m.text.trim().slice(0, 2000)}\n` +
        `(設定在${via ? `另一台機器 ${via}` : "這台"}:用 ${w} get${sp} 看現況,${w} set${sp} … / set-state NAME${sp} … 改,` +
        `參數同 k-chan skill(或那個檔開頭)。${via ? "動作 / 聲音檔要在那台,這種請使用者在設定視窗選檔。" : ""}不要直接改 config.json,改完說一聲)`;
      const r = await run(HC, ["send", t.address, msg]);
      note = r.ok ? `已交給 ${L.labelOf(t)}(${t.address}),它改完這裡會更新` : `送不過去(${t.address}):${r.stderr.trim().slice(0, 120)}`;
      log("ask", id, t.address, r.ok ? "sent" : r.stderr.trim());
    }
    await openConfig(id, { raise: false, note });
  } else if (m.act === "preview" && STATE_NAME.test(m.state || "")) {
    const sp = config().spaces[id];
    await show({ address: PREVIEW, name: sp.name || id, _space: id }, "preview", m.state);
  }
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
    const spaces = config().spaces || {};
    list = list.filter((t) => (t._space = L.spaceOf(t, spaces, WIN)));   // only Spaces with Chan on
    for (const t of list) if (String(t.address).includes("/")) remoteOf.set(t._space, String(t.address).split("/")[0]);
    syncRepoChars().catch((e) => log("repo character:", e.message));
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
        const w = shownIn(c.address);
        if (w) dismiss(w.key);                               // you went and looked: no need to wave any more
      }
    }
    for (const w of [...wins.values()]) if (w.shown && !w.previewing && !next.has(w.shown)) dismiss(w.key);  // Space off, or gone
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
  DAEMON = true;
  fs.mkdirSync(D, { recursive: true });
  fs.writeFileSync(path.join(D, "watch.pid"), String(process.pid));
  try { evOffset[CONF_EVENTS] = fs.statSync(CONF_EVENTS).size; } catch {}
  // Windows left from before (or the one-window version): start with none open.
  let left = []; try { left = fs.readdirSync(path.join(FD, "windows")); } catch {}
  for (const f of left) {
    if (f === "k-chan.json" || f.startsWith("k-chan-w")) { try { fs.unlinkSync(path.join(FD, "windows", f)); } catch {} }
  }
  log("k-chan watching", HOME);
  await refresh();                                           // seeds: what is already done stays quiet
  follow();
  setInterval(refresh, POLL);
  let heading = false;
  setInterval(async () => { if (heading) return; heading = true; try { await checkHeads(); } catch {} heading = false; }, 20000);
  let ticking = false;
  setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      for (const w of [...wins.values()]) for (const e of readEvents(eventsOf(w.name))) await onEvent(w.key, e);
      for (const e of readEvents(CONF_EVENTS)) await onConfigEvent(e);
      const ttl = ttlOf(config()), now = Date.now();
      const expired = [...overrides.values()].some((o) => now - o.t >= ttl);
      const req = readRequests();
      for (const u of req.ui) {
        if (u.ui === "config") await openConfig(u.space || null);
        else if (u.ui === "refresh") { await refresh(); await openConfig(confSpace, { raise: false }); }
        else if (u.ui === "changed" && u.space) await settingsChanged(u.space);   // `set` / `set-state` from the command line
        else if (u.ui === "show") await showAsked(u);                             // `show` from the command line
      }
      if (req.changed || expired) await evaluate();
    } finally { ticking = false; }
  }, 400);
}

// ---------------------------------------------------------------- commands
function opts(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--clear") o.clear = true;
    else if (["--remove", "--here", "--use"].includes(a)) o[a.slice(2)] = true;
    else if (["--line", "--terminal", "--space", "--name", "--path", "--background", "--bg-opacity", "--char-opacity", "--character", "--id",
      "--fade-behind", "--describe", "--popup", "--notify", "--lines", "--anim", "--frames", "--fps", "--voice", "--unset"].includes(a)) o[a.slice(2)] = args[++i];
    else o._.push(a);
  }
  return o;
}

const [cmd, ...rest] = ARGV;
const PID = path.join(D, "watch.pid");
const watching = () => { const pid = Number(readJSON(PID)); return pid && alive(pid) ? pid : 0; };
function startBg() {                                         // the watcher in the background; false when one runs already
  if (watching()) return false;
  fs.mkdirSync(D, { recursive: true });
  const out = fs.openSync(path.join(D, "watch.log"), "a");
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "run"], { env: ENV, detached: true, stdio: ["ignore", out, out], windowsHide: true });
  child.unref();
  return true;
}
const ask = (req) => writeJSON(path.join(REQ, `_ui-${Date.now()}-${process.pid}.json`), req);
/** The look for the Space the current folder is in (what `states` / `state` check against). */
const hereLook = () => { const cfg = config(); return lookOf(cfg, L.spaceAt(process.cwd(), cfg.spaces, WIN)); };

if (cmd === "run") {
  await main();
} else if (cmd === "start") {
  console.log(startBg() ? "started" : "running");
} else if (cmd === "enable" || cmd === "disable") {
  const o = opts(rest);
  if (!o.space) { console.error(`usage: watch.mjs ${cmd} --space ID [--name NAME] [--path FOLDER]`); process.exit(2); }
  const cfg = config();
  cfg.spaces = cfg.spaces || {};
  const cur = cfg.spaces[o.space] || {};
  cfg.spaces[o.space] = { ...cur, ...(o.name ? { name: o.name } : {}), ...(o.path ? { path: o.path } : {}), enabled: cmd === "enable" };
  writeJSON(path.join(D, "config.json"), cfg);
  ask({ ui: "refresh" });
  const started = cmd === "enable" && startBg();
  console.log(`k-chan ${cmd}d for ${cfg.spaces[o.space].name || o.space}${started ? " (watcher started)" : ""}`);
} else if (cmd === "config") {
  const o = opts(rest);
  if (o.space && (o.name || o.path)) {                       // known to k-chan from now on, even while off
    const cfg = config();
    cfg.spaces = cfg.spaces || {};
    const cur = cfg.spaces[o.space] || { enabled: false };
    cfg.spaces[o.space] = { ...cur, ...(o.name ? { name: o.name } : {}), ...(o.path ? { path: o.path } : {}) };
    writeJSON(path.join(D, "config.json"), cfg);
  }
  ask({ ui: "config", space: o.space || null });
  startBg();
  console.log("k-chan: config window asked for");
} else if (cmd === "get" || cmd === "set" || cmd === "set-state") {
  // Settings of the Space this folder is in (or --space), for an agent to read and change (k-chan skill).
  const o = opts(rest);
  const cfg = config();
  const id = o.space || L.spaceAt(process.cwd(), cfg.spaces, WIN);
  const fail = (t, code = 1) => { console.error("k-chan: " + t); process.exit(code); };
  if (!id || !cfg.spaces?.[id]) fail("this folder is in no Space k-chan knows: the user turns it on first (Space right-click → Enable Chan)", 2);
  if (cmd === "get") {
    const d = configData(id);
    console.log(JSON.stringify({ space: id, name: cfg.spaces[id].name || id, ...d.cfg, character: d.character,
      states: d.states.map(({ name, builtin, describe, popup, notify, anim, voice, lines }) => ({ name, builtin, describe, popup, notify, anim, voice, lines: lines ? lines.split("\n") : [] })) }, null, 2));
    process.exit(0);
  }
  const onOff = (v, flag) => (v === undefined ? undefined : v === "on" ? true : v === "off" ? false : fail(`${flag} takes on or off`));
  const pct = (v, flag, lo) => {                             // 0.85 or 85 (percent)
    if (v === undefined) return undefined;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 100) fail(`${flag} takes 0–1 or 0–100`);
    return Math.max(lo, n > 1 ? n / 100 : n);
  };
  const steps = [];
  if (cmd === "set") {
    if (o.background !== undefined && !L.colorOf(o.background)) fail("--background takes #rgb or #rrggbb");
    if (o.character !== undefined && o.character !== "none" && !characterIds().includes(o.character)) {
      fail(`no character "${o.character}". Installed: ${characterIds().join(", ") || "(none)"}; add one with add-character`);
    }
    steps.push({ act: "save", character: o.character === "none" ? "" : o.character, background: o.background, bgOpacity: pct(o["bg-opacity"], "--bg-opacity", 0),
      charOpacity: pct(o["char-opacity"], "--char-opacity", 0.1), fadeBehind: onOff(o["fade-behind"], "--fade-behind"), states: {} });
  } else {
    const name = o._[0];
    if (!name || !STATE_NAME.test(name)) fail("usage: watch.mjs set-state NAME [--describe T] [--popup on|off] [--notify on|off] [--lines \"a\\nb\"] [--anim FILE [--frames N] [--fps N]] [--voice FILE] [--unset anim|voice] [--remove]", 2);
    if (o.remove) {
      if (L.BUILTIN_STATES[name]) fail(`${name} is one of herdr's four states; it can be changed, not removed`);
      steps.push({ act: "save", states: {}, remove: [name] });
    } else {
      const st = {};
      if (o.describe !== undefined) st.describe = String(o.describe);
      if (o.popup !== undefined) st.popup = onOff(o.popup, "--popup");
      if (o.notify !== undefined) st.notify = onOff(o.notify, "--notify");
      if (o.lines !== undefined) st.lines = String(o.lines).replace(/\\n/g, "\n");
      const frames = o.frames !== undefined ? Number(o.frames) : undefined, fps = o.fps !== undefined ? Number(o.fps) : undefined;
      if (frames !== undefined) st.frames = frames;
      if (fps !== undefined) st.fps = fps;
      steps.push({ act: "save", states: { [name]: st } });
      for (const kind of ["anim", "voice"]) {
        if (!o[kind]) continue;
        const f = path.resolve(o[kind]);
        let buf; try { buf = fs.readFileSync(f); } catch { fail(`can't read ${o[kind]}`); }
        steps.push({ act: "file", state: name, kind, name: path.basename(f), data: "data:;base64," + buf.toString("base64"), frames, fps });
      }
      if (o.unset) steps.push({ act: "unset", state: name, kind: o.unset });
    }
  }
  for (const m of steps) { const err = applyConfig({ ...m, space: id }); if (err) fail(err); }
  ask({ ui: "changed", space: id });
  console.log(`k-chan: ${cfg.spaces[id].name || id} updated${watching() ? "" : " (watcher is not running: it shows next time it starts)"}`);
} else if (cmd === "characters") {
  console.log(`folder: ${path.join(D, "characters")}`);
  for (const id of characterIds()) console.log(`${id} — ${readJSON(path.join(D, "characters", id, "character.json"))?.name || ""}`);
} else if (cmd === "add-character") {
  // A character pack an agent made (k-chan-make skill): checked, copied to characters/<id>/, and with
  // --use put on the Space this folder is in (or --space).
  const o = opts(rest);
  const fail = (t, code = 1) => { console.error("k-chan: " + t); process.exit(code); };
  const src = o._[0] && path.resolve(o._[0]);
  if (!src) fail("usage: watch.mjs add-character FOLDER [--id ID] [--use [--space ID]]", 2);
  const def = readJSON(path.join(src, "character.json"));
  if (!def) fail(`no readable character.json in ${src}`);
  const id = L.charId(o.id || path.basename(src));
  if (!id) fail("--id: letters, digits, . - and _ only");
  const sizeOf = (rel) => { try { const st = fs.statSync(path.join(src, rel)); return st.isFile() ? st.size : -1; } catch { return -1; } };
  const c = L.checkPack(def, sizeOf);
  if (c.errors.length) fail("the pack has problems:\n  " + c.errors.join("\n  "));
  let spaceId = null;
  if (o.use) {
    const cfg = config();
    spaceId = o.space || L.spaceAt(process.cwd(), cfg.spaces, WIN);
    if (!spaceId || !cfg.spaces?.[spaceId]) fail("this folder is in no Space k-chan knows: the user turns it on first (Space right-click → Enable Chan)", 2);
  }
  const dest = path.join(D, "characters", id);
  fs.rmSync(dest, { recursive: true, force: true });
  for (const rel of c.files) { fs.mkdirSync(path.dirname(path.join(dest, rel)), { recursive: true }); fs.copyFileSync(path.join(src, rel), path.join(dest, rel)); }
  writeJSON(path.join(dest, "character.json"), def);
  for (const w of c.warnings) console.log("note: " + w);
  if (spaceId) {
    const err = applyConfig({ act: "save", space: spaceId, character: id, states: {} });
    if (err) fail(err);
    ask({ ui: "changed", space: spaceId });
  }
  console.log(`k-chan: character ${id} installed (${c.files.length} files)` + (spaceId ? ` and put on ${config().spaces[spaceId].name || spaceId}` : "; pick it in Chan config, or run again with --use"));
} else if (cmd === "spaces") {
  console.log(JSON.stringify(config().spaces || {}));
} else if (cmd === "stop") {
  const pid = watching();
  if (pid) { process.kill(pid); console.log("stopped"); } else console.log("not running");
  try { fs.unlinkSync(PID); } catch {}
} else if (cmd === "show") {
  const o = opts(rest), cfg = config();
  // With the look of --space (a Space on another machine has no folder here), else the one this folder is in.
  const id = o.space || L.spaceAt(process.cwd(), cfg.spaces, WIN);
  if (o.space && !cfg.spaces?.[id]) { console.error(`k-chan: no Space ${id} in config (spaces lists them)`); process.exit(2); }
  const name = o._[0] || cfg.spaces?.[id]?.name || "my-app";
  if (watching()) {                                          // the watcher opens it: then the window answers
    ask({ ui: "show", space: id || null, name: o._[0] || null, address: o._[1] || null, here: !!o.here });
    console.log("shown (by the watcher)");
  } else {
    await show({ address: o._[1] || "t0", name, _space: id }, "working", "done");
    console.log("shown (the watcher is not running: clicks and typing won't do anything)");
  }
} else if (cmd === "states") {
  const { def } = hereLook();
  for (const [k, v] of Object.entries(L.statesOf(def))) {
    console.log(`${k}${v.builtin ? " (herdr)" : ""}${v.popup ? " [pops up]" : ""}${v.notify ? " [walks out to notify]" : ""} — ${v.describe || ""}`);
  }
} else if (cmd === "say") {
  // The agent's own short reply for this turn (the Stop hook keeps it instead of the reply's first sentence).
  const o = opts(rest);
  const terminal = o.terminal || process.env.HC_TERMINAL_ID;
  const line = String(o._.join(" ") || "").trim().slice(0, 80);
  if (!terminal) { console.error("k-chan: which terminal? Run this inside a herdr-core terminal, or add --terminal T"); process.exit(2); }
  if (!line) { console.error('usage: watch.mjs say "short reply"'); process.exit(2); }
  writeJSON(path.join(D, "slugs", safeName(terminal) + ".json"), { line, t: Date.now(), explicit: true });
  // said out loud too, when config voice.slugTts is set here (made in the background)
  if (config().voice?.slugTts?.command) spawn(process.execPath, [path.join(HERE, "slug.mjs"), "tts", terminal, process.cwd()],
    { detached: true, stdio: "ignore", windowsHide: true, env: { ...process.env, HERDR_APP_HOME: HOME } }).unref();
  console.log(`k-chan: ${terminal} will say "${line}" when it pops up done`);
} else if (cmd === "state") {
  const o = opts(rest);
  const terminal = o.terminal || process.env.HC_TERMINAL_ID;
  if (!terminal) { console.error("k-chan: which terminal? Run this inside a herdr-core terminal, or add --terminal T"); process.exit(2); }
  const name = o._[0];
  if (!o.clear) {
    if (!name) { console.error("usage: watch.mjs state NAME [--line TEXT] [--voice FILE] | state --clear"); process.exit(2); }
    const { def } = hereLook();
    const c = L.checkState(def, name);
    if (!c.ok) { console.error(`k-chan: this character has no state "${name}". It has: ${c.names.join(", ")}`); process.exit(1); }
  }
  // --voice: a sound file of the agent's own to say it with (copied: the agent may delete its file).
  let voice = null;
  if (!o.clear && o.voice) {
    const ext = path.extname(o.voice).toLowerCase();
    let size = -1; try { size = fs.statSync(o.voice).size; } catch {}
    if (!UPLOAD.voice.includes(ext) || size <= 0 || size > MAX_FILE) { console.error(`k-chan: --voice wants an ${UPLOAD.voice.join(" / ")} file up to 4 MB`); process.exit(2); }
    voice = path.join(D, "agent-voice", safeName(terminal) + ext);
    fs.mkdirSync(path.dirname(voice), { recursive: true });
    fs.copyFileSync(o.voice, voice);
  }
  writeJSON(path.join(REQ, safeName(terminal) + ".json"), o.clear ? { terminal, clear: true } : { terminal, state: name, line: o.line || null, voice });
  console.log(`k-chan: ${terminal} → ${o.clear ? "(follows herdr-core again)" : name}${watching() ? "" : "  (the watcher is not running; it takes effect once it starts)"}`);
} else {
  console.error("usage: watch.mjs start|run|stop|show [NAME [ADDRESS]] [--space ID]|states|state NAME [--line TEXT] [--terminal T]|state --clear\n" +
    "       watch.mjs enable|disable --space ID [--name NAME] [--path FOLDER]|config [--space ID [--name NAME] [--path FOLDER]]|spaces\n" +
    "       watch.mjs characters|add-character FOLDER [--id ID] [--use [--space ID]]");
  process.exit(2);
}

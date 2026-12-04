#!/usr/bin/env node
// Claude Code Stop hook (the k-chan plugin): when the agent finishes a reply, keep its first sentence
// as this terminal's short reply ("slug"). The k-chan watcher shows it in the character's bubble
// (and says it, with a voice) when the terminal pops up as done. Never fails the agent: exits 0.
//
// Writes <App home>/data/k-chan/slugs/<terminal>.json { line, t } on the agent's own machine; a
// watcher on another machine reads it from there (hc exec). A line the agent set itself with
// `watch.mjs say` in this turn (explicit, under 5 minutes old) is kept.
//
// Said out loud too, when this machine's config.json has voice.slugTts: { command: [prog, …args with
// {text} / {out} / {who}], ext: "wav", who: "moni" } ({who}: the repo's .k-chan/character.json "tts",
// else that default). Made in the background (`slug.mjs tts TERMINAL CWD`) into slugs/, named in the
// slug's "audio"; the watcher plays it once it is there.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { slugOf, ttsArgs } from "./lib.mjs";

const HOME = process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app");
const safe = (s) => String(s).replace(/[^\w.-]/g, "_");
const slugFile = (terminal) => path.join(HOME, "data", "k-chan", "slugs", safe(terminal) + ".json");
const readJSON = (p) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } };
const slugTts = () => readJSON(path.join(HOME, "data", "k-chan", "config.json"))?.voice?.slugTts;

if (process.argv[2] === "tts") {
  const [, , , terminal, cwd] = process.argv;
  const tts = slugTts(), s = readJSON(slugFile(terminal));
  if (!tts?.command || !s?.line) process.exit(0);
  const ext = /^[a-z0-9]{2,4}$/.test(tts.ext || "") ? tts.ext : "wav";
  const name = safe(terminal) + "-" + s.t + "." + ext, out = path.join(path.dirname(slugFile(terminal)), name);
  const who = String(readJSON(path.join(cwd || ".", ".k-chan", "character.json"))?.tts || tts.who || "");
  const args = ttsArgs(tts.command.map((a) => String(a).replaceAll("{who}", who)), s.line, out);
  if (!args) process.exit(0);
  const env = { ...process.env }; delete env.CLAUDECODE; delete env.TMUX;
  spawnSync(args[0], args.slice(1), { stdio: "ignore", timeout: 120000, windowsHide: true, env });
  const now = readJSON(slugFile(terminal));
  if (fs.existsSync(out) && now?.t === s.t) fs.writeFileSync(slugFile(terminal), JSON.stringify({ ...now, audio: name }));
  // older recordings of this terminal go
  for (const f of fs.readdirSync(path.dirname(out))) if (f !== name && f.startsWith(safe(terminal) + "-") && !f.endsWith(".json")) try { fs.unlinkSync(path.join(path.dirname(out), f)); } catch {}
  process.exit(0);
}

const terminal = process.env.HC_TERMINAL_ID;
if (!terminal) process.exit(0);
const file = slugFile(terminal);

/** The last thing the assistant wrote: from the hook's input, else the transcript's tail. */
function lastReply(input) {
  if (typeof input.last_assistant_message === "string") return input.last_assistant_message;
  if (!input.transcript_path) return "";
  let text = "";
  try {
    const fd = fs.openSync(input.transcript_path, "r"), size = fs.fstatSync(fd).size, n = Math.min(size, 2 * 1024 * 1024);
    const buf = Buffer.alloc(n); fs.readSync(fd, buf, 0, n, size - n); fs.closeSync(fd);
    text = buf.toString("utf8");
  } catch { return ""; }
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    let e; try { e = JSON.parse(lines[i]); } catch { continue; }
    if (e.type !== "assistant") continue;
    const c = e.message?.content;
    const t = typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b?.type === "text").map((b) => b.text).join("\n") : "";
    if (t.trim()) return t;
  }
  return "";
}

try {
  let raw = ""; for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || "{}");
  let old = null; try { old = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  if (!(old?.explicit && Date.now() - old.t < 5 * 60000)) {
    const line = slugOf(lastReply(input));
    if (line) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify({ line, t: Date.now() }));
      if (slugTts()?.command) spawn(process.execPath, [fileURLToPath(import.meta.url), "tts", terminal, input.cwd || process.cwd()],
        { detached: true, stdio: "ignore", windowsHide: true }).unref();
    }
  }
} catch {}
process.exit(0);

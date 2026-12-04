#!/usr/bin/env node
// Claude Code Stop hook (the k-chan plugin): when the agent finishes a reply, keep its first sentence
// as this terminal's short reply ("slug"). The k-chan watcher shows it in the character's bubble
// (and says it, with a voice) when the terminal pops up as done. Never fails the agent: exits 0.
//
// Writes <App home>/data/k-chan/slugs/<terminal>.json { line, t } on the agent's own machine; a
// watcher on another machine reads it from there (hc exec). A line the agent set itself with
// `watch.mjs say` in this turn (explicit, under 5 minutes old) is kept.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { slugOf } from "./lib.mjs";

const terminal = process.env.HC_TERMINAL_ID;
if (!terminal) process.exit(0);
const HOME = process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app");
const file = path.join(HOME, "data", "k-chan", "slugs", String(terminal).replace(/[^\w.-]/g, "_") + ".json");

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
    }
  }
} catch {}
process.exit(0);

// node setup.mjs [--remove]   tells the coding agents on this machine about the 👉 lines (rule.md):
//   Claude Code            the plugin k-links@herdr-essentials (a SessionStart hook)
//   Codex                  a marked block in ~/.codex/AGENTS.md
//   Gemini CLI, Antigravity (agy)   the same block in ~/.gemini/GEMINI.md
// Only for agents that are here. Again after an update: the block and the plugin are brought up to date.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url)), home = os.homedir(), remove = process.argv.includes("--remove");
const START = "<!-- k-links:start (herdr-essentials; setup.mjs writes this block again) -->", END = "<!-- k-links:end -->";
const BLOCK = /\n*<!-- k-links:start[\s\S]*?<!-- k-links:end -->\n*/;
const say = (s) => console.log(`k-links 👉: ${s}`);

function block(file, who) {
  if (!fs.existsSync(path.dirname(file))) return;
  let was = "";
  try { was = fs.readFileSync(file, "utf8"); } catch (e) { if (e.code !== "ENOENT") throw e; }
  const rest = was.replace(BLOCK, "\n\n").trim();
  const rule = remove ? "" : `${START}\n${fs.readFileSync(path.join(here, "rule.md"), "utf8").trim()}\n${END}`;
  const next = [rest, rule].filter(Boolean).join("\n\n");
  if (next.trim() === was.trim()) return;
  fs.writeFileSync(file, next ? next + "\n" : "");
  say(`${who}: ${file} ${remove ? "拿掉規則" : "寫好規則(新開的 session 生效)"}`);
}

function claude() {
  const run = (...args) => spawnSync("claude", ["plugin", ...args], { encoding: "utf8", timeout: 120000, windowsHide: true });
  const list = run("list", "--json");
  if (list.error) return;
  let all = [], markets = [];
  try { all = JSON.parse(list.stdout); } catch {}
  const have = all.find((p) => p.id === "k-links@herdr-essentials" && p.scope === "user");
  const want = JSON.parse(fs.readFileSync(path.join(here, ".claude-plugin/plugin.json"), "utf8")).version;
  if (remove) { if (have) { run("uninstall", "k-links@herdr-essentials"); say("Claude Code: 拿掉 plugin"); } return; }
  if (have?.version === want) return;
  try { markets = JSON.parse(run("marketplace", "list", "--json").stdout); } catch {}
  const steps = [
    markets.some((m) => m.name === "herdr-essentials") ? ["marketplace", "update", "herdr-essentials"] : ["marketplace", "add", path.resolve(here, "../../..")],
    have ? ["update", "k-links@herdr-essentials"] : ["install", "k-links@herdr-essentials"],
  ];
  for (const step of steps) {
    const r = run(...step);
    if (r.status !== 0) return say(`Claude Code: 沒裝成(claude plugin ${step.join(" ")}):${(r.stderr || r.stdout || "").trim().slice(-300)}`);
  }
  say(`Claude Code: plugin k-links ${want} 裝好(新開的 session 生效)`);
}

block(path.join(process.env.CODEX_HOME || path.join(home, ".codex"), "AGENTS.md"), "Codex");
block(path.join(home, ".gemini", "GEMINI.md"), "Gemini");
claude();

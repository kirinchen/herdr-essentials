#!/usr/bin/env node
// k-lens (herdr-essentials): capture the desktop, mark part of it, get a PNG.
//
//   node lens.mjs capture [--home <App home>]
//
// Takes the whole desktop, opens it full screen in a k-float window (k-lens/page.html): drag a box,
// mark it up (pen, box, arrow), Enter saves the box as a PNG in the temp folder and prints its path;
// Esc prints nothing and exits 1. Node 18+, no packages. The k-lens mod and k-chan's 🔍 run this.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ARGV = process.argv.slice(2);
const homeAt = ARGV.indexOf("--home");
const HOME = path.resolve(homeAt >= 0 ? ARGV.splice(homeAt, 2)[1] : process.env.HERDR_APP_HOME ||
  path.join(process.platform !== "win32" && process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "herdr-app"));
const FD = path.join(HOME, "data", "k-float");
const ID = "k-lens";
const SPEC = path.join(FD, "windows", ID + ".json");
const EVENTS = path.join(FD, "events", ID + ".jsonl");
const WIN = process.platform === "win32";
const KFLOAT = process.env.K_LENS_KFLOAT || path.join(HOME, "tools", "k-float", "target", "release", WIN ? "k-float.exe" : "k-float");
const ENV = { ...process.env }; delete ENV.TMUX; delete ENV.CLAUDECODE;
const WAIT_MS = 9 * 60 * 1000;                               // inside the mod's 10-minute exec limit

const run = (cmd, args) => new Promise((res) => execFile(cmd, args, { env: ENV, timeout: 20000, windowsHide: true },
  (err, stdout, stderr) => res({ ok: !err, stdout: String(stdout || ""), stderr: String(stderr || err?.message || "") })));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJSON = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const fail = (msg) => { console.error("k-lens: " + msg); process.exit(2); };

// The whole desktop as a PNG file. Windows: every screen (the virtual screen), at device pixels.
const PS_SHOT = (out) => [
  "Add-Type -AssemblyName System.Windows.Forms, System.Drawing",
  "Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public class D { [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware(); }'",
  "[D]::SetProcessDPIAware() | Out-Null",
  "$b = [Windows.Forms.SystemInformation]::VirtualScreen",
  "$i = New-Object Drawing.Bitmap $b.Width, $b.Height",
  "$g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size)",
  `$i.Save('${out.replace(/'/g, "''")}', [Drawing.Imaging.ImageFormat]::Png)`,
].join("; ");
async function shot(out) {
  const r = WIN ? await run("powershell.exe", ["-NoProfile", "-Command", PS_SHOT(out)])
    : process.platform === "darwin" ? await run("screencapture", ["-x", out])
    : await run(KFLOAT, ["shot", out]);
  if (!r.ok || !fs.existsSync(out)) fail("can't take the screenshot: " + r.stderr.trim().slice(0, 300));
}

/** The box the screens make together, in logical pixels (k-float's screens.json); null: unknown. */
export function desktop(screens) {
  const s = (Array.isArray(screens) ? screens : []).filter((m) => [m?.x, m?.y, m?.width, m?.height].every(Number.isFinite));
  if (!s.length) return null;
  const x = Math.min(...s.map((m) => m.x)), y = Math.min(...s.map((m) => m.y));
  return { x, y, width: Math.max(...s.map((m) => m.x + m.width)) - x, height: Math.max(...s.map((m) => m.y + m.height)) - y };
}

async function capture() {
  const full = path.join(os.tmpdir(), `herdr-lens-${stamp()}-${process.pid}-full.png`);
  await shot(full);
  const buf = fs.readFileSync(full);
  fs.rmSync(full, { force: true });
  // PNG IHDR: the picture's size in device pixels (used when screens.json isn't there yet).
  const pw = buf.readUInt32BE(16), ph = buf.readUInt32BE(20);
  const box = desktop(readJSON(path.join(FD, "screens.json"))) || { x: 0, y: 0, width: pw, height: ph };
  fs.mkdirSync(path.dirname(SPEC), { recursive: true });
  fs.mkdirSync(path.dirname(EVENTS), { recursive: true });
  fs.rmSync(EVENTS, { force: true });
  const spec = {
    id: ID, html: fs.readFileSync(path.join(HERE, "page.html"), "utf8"),
    x: box.x, y: box.y, width: box.width, height: box.height,
    frame: false, topmost: true, focus: true,
    data: { image: "data:image/png;base64," + buf.toString("base64"), width: pw, height: ph },
  };
  fs.writeFileSync(SPEC, JSON.stringify(spec));
  const r = await run(KFLOAT, ["start", FD]);
  if (!r.ok) { fs.rmSync(SPEC, { force: true }); fail("k-float didn't start (is it built? ./install.sh): " + r.stderr.trim()); }
  const end = Date.now() + WAIT_MS;
  let answer = null;
  while (!answer && Date.now() < end) {
    await sleep(150);
    let text = ""; try { text = fs.readFileSync(EVENTS, "utf8"); } catch {}
    for (const line of text.split("\n")) {
      let e; try { e = JSON.parse(line); } catch { continue; }
      if (e.type === "closed") answer = { cancel: true };
      else if (e.type === "message" && e.data && (e.data.png || e.data.cancel)) answer = e.data;
    }
  }
  fs.rmSync(SPEC, { force: true });                            // closes the window
  setTimeout(() => fs.rmSync(EVENTS, { force: true }), 1500);
  const m = answer && typeof answer.png === "string" && answer.png.match(/^data:image\/png;base64,(.+)$/);
  if (!m) process.exitCode = 1;
  else {
    const out = path.join(os.tmpdir(), `herdr-lens-${stamp()}.png`);
    fs.writeFileSync(out, Buffer.from(m[1], "base64"));
    console.log(out);
  }
}

const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {   // not when a test imports it
  if (ARGV[0] === "capture") await capture();
  else { console.error("usage: lens.mjs capture [--home <App home>]"); process.exit(2); }
}

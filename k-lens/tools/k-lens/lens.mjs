#!/usr/bin/env node
// k-lens (herdr-essentials): capture the desktop, mark part of it, get a PNG.
//
//   node lens.mjs capture [--home <App home>]
//
// Windows: one see-through k-float window over each screen (k-lens/page.html, the live desktop under
// it), placed in device pixels so screens with different scales line up: drag a box, mark it up (pen,
// box, arrow), Enter closes the windows and only then takes that box off the screen, marks drawn on.
// Elsewhere: takes the whole desktop first and shows it full screen in one window, same tools.
// The PNG goes to the temp folder and its path is printed; Esc prints nothing and exits 1.
// Node 18+, no packages. The k-lens mod and k-chan's 🔍 run this.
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

// A box of the screen (device pixels) as a PNG, a transparent PNG of marks drawn over it (Windows).
const PS_CUT = (x, y, w, h, marks, out) => [
  "Add-Type -AssemblyName System.Drawing",
  "Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public class D { [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware(); }'",
  "[D]::SetProcessDPIAware() | Out-Null",
  `$i = New-Object Drawing.Bitmap ${w}, ${h}`,
  `$g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(${x}, ${y}, 0, 0, $i.Size)`,
  marks ? `$m = [Drawing.Image]::FromFile('${marks.replace(/'/g, "''")}'); $g.DrawImage($m, 0, 0, ${w}, ${h}); $m.Dispose()` : "",
  `$i.Save('${out.replace(/'/g, "''")}', [Drawing.Imaging.ImageFormat]::Png)`,
].filter(Boolean).join("; ");

/** Which screens can be covered in device pixels (k-float 0.4.2's screens.json); null: not this way. */
export function liveScreens(screens) {
  const s = Array.isArray(screens) ? screens.filter((m) => [m?.px, m?.py, m?.pw, m?.ph, m?.scale].every(Number.isFinite) && m.pw > 0 && m.ph > 0) : [];
  return s.length ? s : null;
}
/** The box a page sent ({ x, y, w, h } in its CSS pixels, at dpr) on screen `m`, in device pixels. */
export function cutBox(m, box, dpr) {
  const k = Number.isFinite(dpr) && dpr > 0 ? dpr : m.scale;
  const x = Math.round(box.x * k), y = Math.round(box.y * k);
  const w = Math.max(1, Math.min(m.pw - x, Math.round(box.w * k))), h = Math.max(1, Math.min(m.ph - y, Math.round(box.h * k)));
  return { x: m.px + x, y: m.py + y, w, h };
}

async function captureLive(screens) {
  const html = fs.readFileSync(path.join(HERE, "page.html"), "utf8");
  const ids = screens.map((_, i) => `${ID}-${i}`);
  const evOf = (id) => path.join(FD, "events", id + ".jsonl"), specOf = (id) => path.join(FD, "windows", id + ".json");
  fs.mkdirSync(path.join(FD, "windows"), { recursive: true });
  fs.mkdirSync(path.join(FD, "events"), { recursive: true });
  screens.forEach((m, i) => {
    fs.rmSync(evOf(ids[i]), { force: true });
    fs.writeFileSync(specOf(ids[i]), JSON.stringify({ id: ids[i], html, x: m.px, y: m.py, width: m.pw, height: m.ph, physical: true,
      frame: false, topmost: true, transparent: true, focus: i === 0, data: { live: true } }));
  });
  const r = await run(KFLOAT, ["start", FD]);
  const closeAll = () => ids.forEach((id) => fs.rmSync(specOf(id), { force: true }));
  if (!r.ok) { closeAll(); fail("k-float didn't start (is it built? ./install.sh): " + r.stderr.trim()); }
  const end = Date.now() + WAIT_MS;
  let answer = null, on = -1;
  while (!answer && Date.now() < end) {
    await sleep(120);
    ids.forEach((id, i) => {
      let text = ""; try { text = fs.readFileSync(evOf(id), "utf8"); } catch {}
      for (const line of text.split("\n")) {
        let e; try { e = JSON.parse(line); } catch { continue; }
        if (answer) break;
        if (e.type === "closed" && e.by === "user") answer = { cancel: true };
        else if (e.type === "message" && e.data && (e.data.cut || e.data.cancel)) { answer = e.data; on = i; }
      }
    });
  }
  closeAll();                                                  // the windows go before the picture is taken
  setTimeout(() => ids.forEach((id) => fs.rmSync(evOf(id), { force: true })), 1500);
  if (!answer?.cut || on < 0) { process.exitCode = 1; return; }
  await sleep(450);
  const box = cutBox(screens[on], answer.cut, answer.dpr);
  const out = path.join(os.tmpdir(), `herdr-lens-${stamp()}.png`);
  let marks = null;
  const m = typeof answer.marks === "string" && answer.marks.match(/^data:image\/png;base64,(.+)$/);
  if (m) { marks = path.join(os.tmpdir(), `herdr-lens-${stamp()}-${process.pid}-marks.png`); fs.writeFileSync(marks, Buffer.from(m[1], "base64")); }
  const c = await run("powershell.exe", ["-NoProfile", "-Command", PS_CUT(box.x, box.y, box.w, box.h, marks, out)]);
  if (marks) fs.rmSync(marks, { force: true });
  if (!c.ok || !fs.existsSync(out)) fail("can't take the picture: " + c.stderr.trim().slice(0, 300));
  console.log(out);
}

async function capture() {
  const live = WIN && !process.env.K_LENS_FROZEN && liveScreens(readJSON(path.join(FD, "screens.json")));
  if (live) return captureLive(live);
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

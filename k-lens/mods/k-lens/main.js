// k-lens (herdr-essentials): a "Capture" button for any layout, meant to sit next to k-attach's
// Attach. It takes the whole desktop and opens it full screen: drag a box, mark it up (pen, box,
// arrow), Enter pastes the PNG's path into the focused terminal (no Enter there), the way Attach
// does; Claude Code turns it into an image. Esc gives up. Command (bind a key): k-lens.capture.
// Layout: a block { "mod": "k-lens" } about 90 px wide. Needs node, k-float (built by install.sh)
// and <App home>/tools/k-lens/lens.mjs.
import { View, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme, focused, nextCommand, notify, exec, hc, run, spaces, appHome, window } from "herdr";

const home = () => appHome().replace(/[\\/]+$/, "");

// Quoted like a file drop: bare when safe, else '…' (Unix) or "…" (Windows).
function quote(path, windows) {
  if (/^[\w.\/@%+=:,~-]+$/.test(path) && !windows) return path;
  if (windows) return /[\s&()^;,']/.test(path) ? `"${path}"` : path;
  return `'${path.replace(/'/g, `'\\''`)}'`;
}

// Paste a file's path into that terminal, no Enter; a terminal on another machine gets a copy first.
async function pastePath(cx, terminal, space, file) {
  const machine = spaces().find((s) => s.id === space)?.machine ?? null;
  let p = file, windows = (window()?.platform ?? "linux") === "windows";
  if (machine) {
    const r = await hc(["put", terminal.includes("/") ? terminal : `${machine}/${terminal}`, file, "--json"]);
    if (r.code !== 0) { notify({ title: "Capture", body: (r.stderr || r.stdout).trim().slice(0, 300), level: "error" }); return; }
    p = r.stdout.trim();
    try { const j = JSON.parse(p); p = j.path ?? j.landed ?? j.file ?? Object.values(j).find((v) => typeof v === "string") ?? p; } catch {}
    windows = /^[A-Za-z]:\\/.test(p);
  }
  const text = quote(p, windows) + " ";
  const before = cx.read_from_clipboard();                   // terminal.paste reads the clipboard: borrow it
  cx.write_to_clipboard(text);
  run("pane.focus", { terminal });
  run("terminal.paste");
  cx.timer.after(600, (cx) => { if (cx.read_from_clipboard() === text && before !== undefined) cx.write_to_clipboard(before); });
}

let busy = false;
async function capture(cx) {
  const f = focused();
  if (!f?.terminal) { notify({ title: "Capture", body: "Click a terminal first.", level: "warning" }); return; }
  if (busy) return;
  busy = true;
  try {
    const r = await exec("node", [`${home()}/tools/k-lens/lens.mjs`, "capture", "--home", home()], { timeout: 600000 });
    const file = r.stdout.trim().split(/\r?\n/).pop();
    if (r.code === 0 && file) await pastePath(cx, f.terminal, f.space, file);
    else if (r.code !== 1) notify({ title: "Capture failed", body: (r.stderr || r.stdout || `exit ${r.code} (is node on the PATH?)`).trim().slice(0, 300), level: "error" });
  } catch (e) {
    notify({ title: "Capture failed", body: String(e?.message || e).slice(0, 300), level: "error" });
  } finally { busy = false; }
}

export default class Lens extends View {
  init(_p, cx) {
    cx.spawn(async (cx) => {
      for (;;) if ((await nextCommand()) === "capture") cx.spawn(async (cx) => capture(cx));
    });
  }

  render(cx) {
    const t = theme();
    const terminal = Boolean(focused()?.terminal);
    return h_flex().size_full().px(4).gap(2).items_center().justify_end().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8)
      .when(terminal, (el) => el.child(h_flex().id("capture").h(22).px(7).gap(5).flex_none().items_center().rounded(5)
        .bg(t.chrome).text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .tooltip("Capture part of the screen, mark it up, paste it into the terminal")
        .on_click((_e, cx) => { cx.stop_propagation(); cx.spawn(async (cx) => capture(cx)); })
        .child(svg("mods/k-lens/lens.svg").size(13)).child("Capture")));
  }
}

// k-screen (herdr-essentials): a "看畫面" button (an eye) next to Capture. It lends the program used just
// before Herdr (the browser, say) to the agent in the focused terminal: VoiceType
// (github.com/kirinchen/voicetype, Windows) answers with a short note on how to look at it, pasted
// into the terminal without Enter; type the question after it. Speaking instead: VoiceType's Alt+O
// with Herdr in front goes to the same terminal. Command (bind a key): k-screen.lend.
// Layout: a block { "mod": "k-screen" } 34 px wide; draws nothing off Windows.
import { View, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme, focused, nextCommand, notify, exec, run, window } from "herdr";

const windows = () => window()?.platform === "windows";
const fail = (body) => notify({ title: "看畫面", body: String(body).trim().slice(0, 300), level: "error" });

function paste(cx, terminal, text) {
  const before = cx.read_from_clipboard();                   // terminal.paste reads the clipboard: borrow it
  cx.write_to_clipboard(text);
  run("pane.focus", { terminal });
  run("terminal.paste");
  cx.timer.after(600, (cx) => { if (cx.read_from_clipboard() === text && before !== undefined) cx.write_to_clipboard(before); });
}

let busy = false;
async function lend(cx) {
  const terminal = focused()?.terminal;
  if (!terminal) { notify({ title: "看畫面", body: "先點一個 terminal", level: "warning" }); return; }
  if (busy || !/^[\w./-]+$/.test(terminal)) return;
  busy = true;
  try {
    // VoiceType writes this file when it starts; cmd fills in %LOCALAPPDATA%.
    const r = await exec("cmd", ["/d", "/c", `%LOCALAPPDATA%\\voicetype\\vtscreen.cmd - lend ${terminal}`], { timeout: 20000 });
    if (r.code === 0 && r.stdout.trim()) paste(cx, terminal, r.stdout.trim() + "\n");
    else fail((r.stderr || r.stdout).replace(/^vtscreen: /, "") || "VoiceType 沒有回應");
  } catch (e) { fail(e?.message || e); } finally { busy = false; }
}

export default class Screen extends View {
  init(_p, cx) {
    cx.spawn(async (cx) => {
      for (;;) if ((await nextCommand()) === "lend") cx.spawn(async (cx) => lend(cx));
    });
  }

  render(cx) {
    const t = theme();
    return h_flex().size_full().px(3).gap(2).items_center().justify_end().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8)
      .when(windows() && Boolean(focused()?.terminal), (el) => el.child(h_flex().id("lend").h(22).px(7).gap(5).flex_none().items_center().rounded(5)
        .bg(t.chrome).text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .tooltip("看畫面:讓這個 agent 看、操作你剛才用的程式(也可以按住 Alt+O 用說的)")
        .on_click((_e, cx) => { cx.stop_propagation(); cx.spawn(async (cx) => lend(cx)); })
        .child(svg("mods/k-screen/screen.svg").size(14))));
  }
}

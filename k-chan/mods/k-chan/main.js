// k-chan (herdr-essentials): a "Chan" button for any layout. The character itself is the watcher,
// <App home>/tools/k-chan/watch.mjs (node, with k-float); this button calls it back for the focused
// Space: Chan on → its window where it was, in the agent's state now; Chan off → turned on first.
// Right-click: Chan config…. Command (bind a key): k-chan.show. Layout: a block { "mod": "k-chan" }
// about 70 px wide. (The VS Code layout's Spaces menu has the same items: Enable / Show Chan / config.)
import { View, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme, focused, nextCommand, notify, exec, readTextFile, spaces, appHome } from "herdr";

const home = () => appHome().replace(/[\\/]+$/, "");
const watcher = () => `${home()}/tools/k-chan/watch.mjs`;

async function call(cmd, args) {
  try {
    const r = await exec("node", [watcher(), "--home", home(), cmd, ...args], { timeout: 20000 });
    if (r.code !== 0) notify({ title: "k-chan failed", body: (r.stderr || r.stdout || "Is node on the PATH?").trim().slice(0, 300), level: "error" });
    return r.code === 0;
  } catch (e) { notify({ title: "k-chan failed", body: String(e?.message || e).slice(0, 300), level: "error" }); return false; }
}

async function chan(config = false) {
  const id = focused()?.space;
  if (!id) { notify({ title: "Chan", body: "Click a terminal in a Space first.", level: "warning" }); return; }
  const sp = spaces().find((s) => s.id === id);
  const args = ["--space", id, ...(sp?.name ? ["--name", sp.name] : []), ...((sp?.folder ?? sp?.path) ? ["--path", sp.folder ?? sp.path] : [])];
  if (config) { await call("config", args); return; }
  let on = false;
  try { on = !!JSON.parse((await readTextFile(`${home()}/data/k-chan/config.json`)) || "{}").spaces?.[id]?.enabled; } catch {}
  if (!on && !(await call("enable", args))) return;
  await call("show", ["--space", id, "--here"]);
}

export default class Chan extends View {
  init(_p, cx) {
    cx.spawn(async (cx) => {
      for (;;) if ((await nextCommand()) === "show") cx.spawn(async () => chan());
    });
  }

  render(cx) {
    const t = theme();
    return h_flex().size_full().px(4).gap(2).items_center().justify_end().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8)
      .when(Boolean(focused()?.space), (el) => el.child(h_flex().id("chan").h(22).px(7).gap(5).flex_none().items_center().rounded(5)
        .bg(t.chrome).text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .tooltip("Call this Space's Agent-chan (right-click: Chan config…)")
        .on_click((_e, cx) => { cx.stop_propagation(); cx.spawn(async () => chan()); })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); cx.spawn(async () => chan(true)); })
        .child(svg("mods/k-chan/smile.svg").size(13)).child("Chan")));
  }
}

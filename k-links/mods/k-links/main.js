// k-links (herdr-essentials): what the agent wants you to open. "For you" lists the 👉 lines of the focused
// terminal's agent (a PR to merge, a file to look at; tools/k-links has the agents write them), one row for
// each thing, newest first; ✓ puts one away until it is handed over again. The other views list every link
// and file that came up in a Claude Code conversation. Claude Code is read from the conversation it keeps
// on disk, any other agent from what is on its terminal (links.js, on the terminal's machine).
// A click opens it, a right click copies it. Layout: a block { "mod": "k-links" }, in k-main the "links"
// child of the side panel ("panel-body"); it reads only while it is shown.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { focused, spaces, layout, theme, run, exec, hc, window, notify, shared, setShared, checking } from "herdr";
import { SCRIPT, FETCH, encodeJob, pick, describe, ago, opensIn, same, stamp, forYou, keepSeen } from "./links.js";

const EVERY = 10000, ROWS = 250, DONE = "k-links.done"; // { conversation: { thing: stamp } }

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) { const found = find(child, id); if (found) return found; }
  return null;
}
function visible() {
  const root = layout(), body = find(root, "panel-body");
  return !find(body, "links") || (!find(root, "panel")?.hidden && body.active === "links");
}
function target() {
  const f = focused();
  return f?.terminal ? { terminal: f.terminal, on: spaces().find((s) => s.id === f.space)?.machine ?? null } : null;
}
async function node(script, job, on, timeout) {
  let r;
  try { r = await exec("node", ["-e", script, encodeJob(job)], { on, timeout }); }
  catch (e) { throw new Error(`Can't run node on ${on ?? "this computer"}: ${e?.message ?? e}`); }
  let out = null;
  try { out = JSON.parse(r.stdout.trim().split("\n").pop()); } catch {}
  if (!out) throw new Error((r.stderr || r.stdout || `node ${r.code}`).trim().slice(-300));
  if (out.error) throw new Error(out.error);
  return out;
}

export default class Links extends View {
  init(_props, cx) {
    this.kind = "you"; this.showDone = false; this.tools = false; this.query = "";
    this.seen = new Map(); // terminal -> its last list, shown while the new one is read
    this.input = InputState.new({ placeholder: "Filter…" });
    this.input.on("change", (_e, cx) => { this.query = this.input.value(); cx.notify(); });
    if (checking()) return;
    cx.timer.every(EVERY, (cx) => this.refresh(cx));
  }

  refresh(cx) {
    if (!visible()) return;
    const at = target() ?? this.at;
    if (!at) return;
    if (at.terminal !== this.at?.terminal) { this.error = null; this.showDone = false; }
    this.at = at;
    if (this.reading === at.terminal) return;
    this.reading = at.terminal;
    cx.spawn(async (cx) => {
      let error = null;
      try {
        const g = await hc(["get", at.terminal, "--json"]);
        const t = g.code === 0 ? JSON.parse(g.stdout) : null;
        if (!t) throw new Error((g.stderr || "hc get failed").trim().slice(0, 300));
        const r = await node(SCRIPT, { pid: t.status?.app === "claude-code" ? t.foreground?.pid : null, terminal: at.terminal.split("/").pop(), cols: t.cols, cwd: t.foreground?.cwd ?? t.cwd }, at.on, 60000);
        const was = this.seen.get(at.terminal), scope = r.session ?? `${at.terminal} ${t.created_ms}`;
        this.seen.set(at.terminal, { ...r, scope, marks: r.screen ? keepSeen(was?.scope === scope ? was.marks : null, r.marks, Date.now()) : r.marks });
      } catch (e) { error = String(e?.message ?? e); }
      if (this.reading === at.terminal) this.reading = null;
      if (this.at.terminal === at.terminal) this.error = error;
      cx.notify();
    });
  }

  open(item, cx) {
    if (item.kind === "url") { if (/^https?:\/\//i.test(item.at)) cx.open_url(item.at); return; }
    const on = this.at?.on ?? null;
    if (opensIn(item.at) === "text") {
      if (!find(layout(), "files")) return this.copy(item, cx);
      setShared("k-files.open", { path: item.at, on, at: Date.now(), back: "links" });
      run("layout.select", { stack: "panel-body", child: "files" });
      return;
    }
    cx.spawn(async () => {
      try {
        if (on) notify({ title: "Fetching…", body: `${describe(item).name} from ${on}` });
        const path = on ? (await node(FETCH, { on, path: item.at }, null, 120000)).path : item.at;
        const p = window()?.platform;
        const r = p === "windows" ? await exec("rundll32.exe", ["url.dll,FileProtocolHandler", path]) : await exec(p === "macos" ? "open" : "xdg-open", [path]);
        if (r.code !== 0) throw new Error((r.stderr || `exit ${r.code}`).trim().slice(0, 300));
      } catch (e) { notify({ title: "Couldn't open it", body: String(e?.message ?? e), level: "error" }); }
    });
  }

  // Kept for the last conversations it was used in.
  setDone(scope, item, done) {
    const all = { ...(shared(DONE) ?? {}) }, mine = { ...all[scope] };
    delete all[scope]; delete mine[same(item)];
    if (done) mine[same(item)] = stamp(item);
    setShared(DONE, Object.fromEntries([...Object.entries(all), [scope, mine]].slice(-60)));
  }

  copy(item, cx) {
    cx.write_to_clipboard(item.at);
    notify({ title: item.kind === "url" ? "Copied link" : "Copied path", body: item.at });
  }

  render(cx) {
    const t = theme(), now = target();
    if (now && now.terminal !== this.at?.terminal && !checking()) this.refresh(cx);
    // Shown just now: don't wait for the timer.
    const shown = visible();
    if (shown && !this.shown && !checking()) this.refresh(cx);
    this.shown = shown;

    const list = this.seen.get(this.at?.terminal), you = this.kind === "you", time = Date.now();
    const mine = you && list ? forYou(list, shared(DONE)?.[list.scope]) : null;
    const all = mine ? (this.showDone ? mine.done : mine.items) : list?.items;
    const items = pick(all, you ? { query: this.query } : this);
    const chip = (id, text, on, tip, act) => div().id(id).flex_none().px(7).h(22).flex().items_center().rounded(5).text_size(11.5).cursor_pointer()
      .bg(on ? t.selected : t.background).text_color(on ? t.foreground : t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip(tip).on_click((_e, cx) => { act(); cx.notify(); }).child(text);
    const kind = (id, text, tip) => chip(`links-${id}`, text, this.kind === id, tip, () => { this.kind = id; });
    const row = (item, i) => {
      const { name, where } = describe(item);
      return h_flex().id(`link-${i}-${item.at}`).h(42).flex_none().px(8).gap(9).items_center().rounded(7).cursor_pointer().hover((s) => s.bg(t.hover))
        .tooltip(item.at)
        .on_click((_e, cx) => this.open(item, cx))
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.copy(item, cx); })
        .child(svg(`mods/k-links/${item.kind === "url" ? "link" : "file"}.svg`).size(14).flex_none().text_color(item.kind === "url" ? t.accent : t.muted))
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().text_size(12.5).child(name))
          .child(div().truncate().text_size(11).text_color(item.note ? t.accent : t.dim).child(where)))
        .when(!you && item.from === "edit", (el) => el.child(div().flex_none().text_size(10.5).text_color(t.ansi2).child("edited")))
        .when(item.time > 0, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(ago(item.time, time))))
        .when(you, (el) => el.child(div().id(`done-${i}`).flex_none().size(22).flex().items_center().justify_center().rounded(5).text_size(12).text_color(t.muted)
          .hover((s) => s.bg(t.selected).text_color(t.foreground)).tooltip(this.showDone ? "Put it back" : "Done: hide it until the agent hands it over again")
          .on_click((_e, cx) => { cx.stop_propagation(); this.setDone(list.scope, item, !this.showDone); cx.notify(); }).child(this.showDone ? "↺" : "✓")));
    };
    const empty = this.error ?? (!this.at ? "No terminal" : !list ? "Reading the conversation…" : all.length ? "Nothing matches"
      : you ? (this.showDone ? "Nothing here" : mine.done.length ? "All done" : "Nothing for you to open yet")
      : list.screen ? "Every link and file: only for Claude Code. For other programs, see For you" : "No links or files yet");
    const line = (text) => div().px(8).py(5).text_size(11).text_color(t.dim).child(text);
    return v_flex().id("k-links").size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background).border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      .child(h_flex().h(42).flex_none().px(10).gap(4).items_center().border_b(1).border_color(t.border)
        .child(kind("you", "For you", "What the agent wants you to open: its 👉 lines")).child(div().flex_1())
        .child(kind("all", "All", "Files and links")).child(kind("file", "Files", "Files that were changed or mentioned")).child(kind("url", "URLs", "Web links"))
        .when(!you, (el) => el.child(chip("links-tools", "+ output", this.tools, "Also links that were only in a tool's output (search results, logs)", () => { this.tools = !this.tools; }))))
      .child(h_flex().h(34).flex_none().px(14).items_center().border_b(1).border_color(t.border)
        .child(Input.new(this.input).flex_1().h_full().text_size(12.5).text_color(t.foreground)))
      .child(v_flex().id("links-list").flex_1().min_h(0).overflow_y_scrollbar().p(6)
        .when(Boolean(this.error) && items.length > 0, (el) => el.child(div().p(8).text_size(12).text_color(t.blocked).child(this.error)))
        .when(mine?.from === "replies" && items.length > 0 && !this.showDone, (el) => el.child(line("No 👉 lines in this conversation: what the replies mention")))
        .children(items.slice(0, ROWS).map(row))
        .when(items.length > ROWS, (el) => el.child(div().p(8).text_size(11).text_color(t.dim).child(`${items.length - ROWS} older ones: type to filter`)))
        .when(!items.length, (el) => el.child(div().p(8).text_size(12).text_color(this.error ? t.blocked : t.dim).child(empty)))
        .when(Boolean(mine) && (mine.done.length > 0 || this.showDone), (el) => el.child(div().id("links-done").px(8).py(5).text_size(11).text_color(t.muted).cursor_pointer().hover((s) => s.text_color(t.foreground))
          .on_click((_e, cx) => { this.showDone = !this.showDone; cx.notify(); }).child(this.showDone ? "← Back" : `Show ${mine.done.length} done`))));
  }
}

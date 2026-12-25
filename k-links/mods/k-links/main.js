// k-links (herdr-essentials): what this conversation is about. The links and files that came up in the
// focused terminal's Claude Code conversation, newest first: files by when they were last changed,
// links by when they were last mentioned. Read from the conversation Claude Code keeps on disk
// (links.js, on the terminal's machine), so the agent has nothing to do and old conversations work too.
// A click opens it, a right click copies it. Layout: a block { "mod": "k-links" }, in k-main the "links"
// child of the side panel ("panel-body"); it reads only while it is shown.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { focused, spaces, layout, theme, run, exec, hc, window, notify, setShared, checking } from "herdr";
import { SCRIPT, FETCH, encodeJob, pick, describe, ago, opensIn } from "./links.js";

const EVERY = 10000, ROWS = 250;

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
    this.kind = "all"; this.tools = false; this.query = "";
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
    if (at.terminal !== this.at?.terminal) { this.error = null; this.none = null; }
    this.at = at;
    if (this.reading === at.terminal) return;
    this.reading = at.terminal;
    cx.spawn(async (cx) => {
      let error = null, none = null;
      try {
        const g = await hc(["get", at.terminal, "--json"]);
        const t = g.code === 0 ? JSON.parse(g.stdout) : null;
        if (t?.status?.app !== "claude-code") none = "No Claude Code conversation in this terminal";
        else {
          const r = await node(SCRIPT, { pid: t.foreground?.pid }, at.on, 60000);
          if (r.none) none = "This terminal's conversation wasn't found";
          else this.seen.set(at.terminal, r.items);
        }
      } catch (e) { error = String(e?.message ?? e); }
      if (this.reading === at.terminal) this.reading = null;
      if (this.at.terminal === at.terminal) { this.error = error; this.none = none; }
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

    const all = this.none ? [] : this.seen.get(this.at?.terminal);
    const items = pick(all, this), time = Date.now();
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
          .child(div().truncate().text_size(11).text_color(t.dim).child(where)))
        .when(item.from === "edit", (el) => el.child(div().flex_none().text_size(10.5).text_color(t.ansi2).child("edited")))
        .child(div().flex_none().text_size(11).text_color(t.dim).child(ago(item.time, time)));
    };
    const empty = this.error ?? this.none ?? (!this.at ? "No terminal" : !all ? "Reading the conversation…" : all.length ? "Nothing matches" : "No links or files yet");
    return v_flex().id("k-links").size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background).border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      .child(h_flex().h(42).flex_none().px(14).gap(4).items_center().border_b(1).border_color(t.border)
        .child(div().font_semibold().child("Links")).child(div().flex_1())
        .child(kind("all", "All", "Files and links")).child(kind("file", "Files", "Files that were changed or mentioned")).child(kind("url", "URLs", "Web links"))
        .child(chip("links-tools", "+ output", this.tools, "Also links that were only in a tool's output (search results, logs)", () => { this.tools = !this.tools; })))
      .child(h_flex().h(34).flex_none().px(14).items_center().border_b(1).border_color(t.border)
        .child(Input.new(this.input).flex_1().h_full().text_size(12.5).text_color(t.foreground)))
      .child(v_flex().id("links-list").flex_1().min_h(0).overflow_y_scrollbar().p(6)
        .when(Boolean(this.error) && items.length > 0, (el) => el.child(div().p(8).text_size(12).text_color(t.blocked).child(this.error)))
        .children(items.slice(0, ROWS).map(row))
        .when(items.length > ROWS, (el) => el.child(div().p(8).text_size(11).text_color(t.dim).child(`${items.length - ROWS} older ones: type to filter`)))
        .when(!items.length, (el) => el.child(div().p(8).text_size(12).text_color(this.error ? t.blocked : t.dim).child(empty))));
  }
}

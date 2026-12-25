// k-status (herdr-essentials): the shipped workspace-status (the bar under the terminals), plus the
// buttons that used to sit right of the tabs: Files, Changes, and Links when the layout has k-links.
// The machine isn't here: the pane header (k-pane) says it. The palette hint goes when there is no room.
// Attach and Paste shot are k-attach, a block of its own at the right end of the bar.
// The branch opens its GitHub page; next to it, the repo's open PR count opens its pull requests
// (github.js: remote → owner/repo, gh or the anonymous API, cached).
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, agents, theme, run, window, keys, shared, layout, exec, settings } from "herdr";
import { parseRemote, pickRemote, branchUrl, pullsUrl, openPulls, Cache } from "./github.js";

// A space's remote rarely changes: look again each minute. PR counts: every 5 minutes per repo.
const remotes = new Cache(60 * 1000), pulls = new Cache(5 * 60 * 1000);

// Asked on the space's machine, like k-spaces reads its git.
async function githubOf(folder, on) {
  const names = await exec("git", ["remote"], { cwd: folder, on, timeout: 10000 });
  const name = names.code === 0 ? pickRemote(names.stdout) : null;
  if (!name) return null;
  const url = await exec("git", ["remote", "get-url", name], { cwd: folder, on, timeout: 10000 });
  return url.code === 0 ? parseRemote(url.stdout) : null;
}

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

export default class WorkspaceStatus extends View {
  // The palette key as actually bound, not a hardcoded one; without a
  // binding the hint stays useful ("commands") instead of lying.
  hint(t) {
    const mac = window()?.platform === "macos";
    const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
    const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
    const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
    const key = parts && parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("");
    return key ? `${key}  commands` : "commands";
  }

  render(cx) {
    const t = theme();
    const space = spaces().find(s => s.active);
    // k-status: the space's GitHub repo and its open PRs, filled in when the answers come.
    const where = space?.folder ? JSON.stringify([space.machine ?? null, space.folder]) : null;
    const wait = (p) => p && cx.spawn(async cx => { await p; cx.notify(); });
    if (where) wait(remotes.ensure(where, () => githubOf(space.folder, space.machine ?? null)));
    const gh = where ? remotes.get(where) : null, repoKey = gh ? `${gh.owner}/${gh.repo}` : null;
    if (repoKey) wait(pulls.ensure(repoKey, () => openPulls(gh, { exec, fetch })));
    const prs = repoKey ? pulls.get(repoKey) : null;
    const link = (id, el, url) => el.id(id).cursor_pointer().rounded(4).hover(s => s.text_color(t.foreground))
      .tooltip(url).on_mouse_down("left", stop).on_click((_e, cx) => { cx.stop_propagation(); cx.open_url(url); });
    const list = agents();
    const needs = list.filter(a => a.status === "blocked").length;
    const label = (icon, text) => h_flex().gap(6).items_center().min_w(0).child(svg(`mods/workspace-chrome/${icon}.svg`).size(13).flex_none()).child(div().min_w(0).truncate().child(text));
    const stop = (_e, cx) => cx.stop_propagation();
    const button = (id, text, icon, on) => h_flex().id(id).h(22).px(7).gap(5).flex_none().items_center().rounded(5)
      .bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted)
      .hover(s => s.bg(t.hover).text_color(t.foreground)).on_mouse_down("left", stop)
      .child(svg(icon).size(13)).child(text);
    // k-status: the side panel's buttons (k-tabs remembers each space's choice).
    const root = layout(), panel = find(root, "panel"), body = find(root, "panel-body");
    const enabled = shared("workspace.panels") ?? ["files", "changes"];
    const panelButton = (id, text, icon) => {
      const on = Boolean(panel) && !panel.hidden && body?.active === id;
      return button(`panel-${id}`, text, icon, on).on_click(() => {
        if (on) run("layout.hide", { id: "panel" });
        else { run("layout.select", { stack: "panel-body", child: id }); run("layout.show", { id: "panel" }); }
      });
    };
    const tight = this.width < 480;
    const roomy = this.width === undefined || this.width >= 620;
    return h_flex().id("k-status").size_full().min_w(0).overflow_hidden()
      .on_size_change((size, cx) => {
        const width = size.width / settings().zoom, was = this.width;
        this.width = width;
        if (was === undefined || (was >= 620) !== (width >= 620) || (was < 480) !== (width < 480)) cx.notify();
      })
      .px(tight ? 10 : 14).gap(tight ? 10 : 16).items_center().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8).text_color(t.muted)
      .when(Boolean(space?.branch), el => el.child(gh ? link("status-branch", label("branch", space.branch), branchUrl(gh, space.branch)).flex_initial() : label("branch", space.branch).flex_initial()))
      .when(typeof prs === "number", el => el.child(link("status-prs", h_flex().gap(5).flex_none().items_center().child(svg("mods/k-status/pull-request.svg").size(13))
        .child(`${prs} ${prs === 1 ? "PR" : "PRs"}`), pullsUrl(gh))))
      .child(h_flex().gap(6).flex_none().items_center().child(div().size(6).rounded(3).bg(t.dim)).child(`${list.length} ${list.length === 1 ? "agent" : "agents"}`)
        .when(needs > 0, el => el.child(div().text_color(t.blocked).child(`· ${needs} ${needs === 1 ? "needs" : "need"} you`))))
      .child(div().flex_1())
      .child(h_flex().gap(2).items_center().flex_none()
        .when(Boolean(panel) && enabled.includes("files"), el => el.child(panelButton("files", "Files", "mods/files/file.svg")))
        .when(Boolean(panel) && enabled.includes("changes"), el => el.child(panelButton("changes", "Changes", "mods/changes/changes.svg")))
        .when(Boolean(panel) && Boolean(find(body, "links")), el => el.child(panelButton("links", "Links", "mods/k-links/link.svg"))))
      .when(roomy, el => el.child(div().id("palette").flex_none().text_color(t.dim).on_click(() => run("app.palette")).child(this.hint(t))));
  }
}

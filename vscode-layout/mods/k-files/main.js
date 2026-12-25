// k-files (herdr-essentials): the shipped files browser, plus Markdown files shown rendered
// (headings, lists, tables, links) with a Source / Preview switch in the header.
// Files on this computer can be edited (Markdown in Source) and saved with Ctrl+S; a file changed
// on disk since it was opened is never overwritten without asking. Leaving a file with unsaved
// changes saves it (edit.js); if that can't be done the draft is kept and shown when it's reopened.
// Another mod can have a file opened here: setShared("k-files.open", { path (whole), on (machine or null),
// at (Date.now()), back? (the panel "←" goes to) }), then select this panel. k-links does.
// A lazy file browser for the focused pane's folder, with bounded previews.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, TextView } from "gpui-base";
import { spaces, panes, focused, exec, readTextFile, writeTextFile, watchFolder, theme, settings, window, notify, shared, run } from "herdr";
import { eolOf, withEol, saveText, readOnlyReason, iconColor } from "./edit.js";

function location() {
  const space = spaces().find(s => s.active), f = focused();
  const pane = f?.pane ? panes().find(p => p.pane === f.pane) : null;
  const on = f?.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { cwd: pane?.cwd || f?.cwd || space?.folder, on, space: space?.id };
}
const key = () => JSON.stringify(location());
const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", toml: "yaml", jsonc: "json", svelte: "html", vue: "html" };
const isWhole = (path) => /^([\\/]|[A-Za-z]:[\\/])/.test(path);
const PER_FOLDER = 500, TOTAL = 5000;
// k-files: these open rendered; Source shows the text as before.
const isMarkdown = (path) => /\.(md|markdown|mdx|mkd)$/i.test(path ?? "");

async function directory(path, on) {
  const windowsDirectory = async () => {
    // Windows PowerShell otherwise uses the console code page; exec decodes UTF-8.
    // Links keep directory attributes even when dangling; check their target.
    // Other reparse points (OneDrive's folders) have no LinkType and are folders.
    // PowerShell reads curly single quotes as quotes too, so they're doubled like '.
    const r = await exec("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & { param($p) @(Get-ChildItem -LiteralPath $p -Force -ErrorAction Stop | Where-Object Name -ne '.git' | Select-Object -First 501 | ForEach-Object { @{ name=$_.Name; dir=($_.PSIsContainer -and (-not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $_.LinkType -or ($_.Target -and [IO.Directory]::Exists(([IO.Path]::Combine([IO.Path]::GetDirectoryName($_.FullName), $_.Target[0])))))) } }) | ConvertTo-Json -Compress } '" + path.replace(/['‘’‚‛]/g, "$&$&") + "'"], { on });
    if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
    const result = JSON.parse(r.stdout || "[]");
    return Array.isArray(result) ? result : [result];
  };
  if (!on && window()?.platform === "windows") return windowsDirectory();
  const script = 'n=0; for p in "$1"/* "$1"/.[!.]* "$1"/..?*; do [ -e "$p" ] || [ -L "$p" ] || continue; name=${p##*/}; [ "$name" = .git ] && continue; if [ -d "$p" ]; then kind=d; else kind=f; fi; printf "%s\\0%s\\0" "$kind" "$name"; n=$((n+1)); [ "$n" -gt 500 ] && break; done; test -d "$1"';
  let r;
  try { r = await exec("sh", ["-c", script, "files", path], { on }); }
  catch (e) {
    if (on && String(e).includes("cannot start sh: program not found")) return windowsDirectory();
    throw e;
  }
  if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
  const fields = r.stdout.split("\0"), out = [];
  for (let i = 0; i + 1 < fields.length; i += 2) out.push({ name: fields[i + 1], dir: fields[i] === "d" });
  return out;
}

export default class Files extends View {
  init(_props, cx) {
    this.saved = new Map();
    this.drafts = new Map(); // full path → { value, disk, conflict? }: unsaved edits that couldn't be saved on leaving
    this.mdVersion = 0;
    this.entries = new Map(); this.folders = new Set(); this.pending = new Set(); this.marks = {};
    this.refresh(cx);
    cx.timer.every(10000, cx => this.refresh(cx));
  }

  watch(root, cx) {
    if (this.on || this.watched === root) return;
    this.watched = root;
    const context = this.context;
    cx.spawn(async cx => {
      try { while (this.context === context) { await watchFolder(root); if (this.current(context)) this.refresh(cx); } }
      catch { if (this.context === context) this.watched = null; }
    });
  }

  current(context) {
    return this.context === context && key() === context.key;
  }

  async loadFolder(path, context) {
    const { on, cwd: root } = context;
    const entries = await directory(path ? `${root}/${path}` : root, on);
    if (!this.current(context) || (path && !this.folders.has(path))) return;
    const used = [...this.entries.entries()].filter(([p]) => p !== path).reduce((n, [, e]) => n + e.length, 0);
    this.entries.set(path, entries.slice(0, Math.max(0, Math.min(PER_FOLDER, TOTAL - used))).sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name)));
    if (entries.length > PER_FOLDER || used + entries.length > TOTAL) this.limited = true;
  }

  refresh(cx) {
    const { cwd, on } = location(), next = key();
    if (next !== this.context?.key) {
      if (this.context) this.saved.set(this.context.key, { folders: this.folders, file: this.file });
      const saved = this.saved.get(next);
      this.context = { key: next, cwd, on }; this.root = cwd; this.on = on; this.entries = new Map(); this.folders = new Set(saved?.folders);
      this.pending = new Set(); this.marks = {}; this.show(null); this.watched = null; this.error = null; this.limited = false;
      this.loading = false;
      if (saved?.file) this.show(saved.file, cx);
    }
    if (!cwd || this.loading) return;
    const context = this.context;
    this.loading = true;
    this.limited = false;
    cx.spawn(async cx => {
      try {
        for (const path of ["", ...this.folders]) {
          if (!this.current(context)) return;
          await this.loadFolder(path, context);
        }
        const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on }).catch(() => null);
        const marks = {};
        if (top?.code === 0) {
          // Writes nothing under .git (index lock, fsmonitor cookie): the folder watch would refresh again.
          const status = await exec("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all"], { cwd, on }).catch(() => null);
          if (status?.code === 0) for (const entry of status.stdout.split("\0").filter(Boolean).slice(0, TOTAL)) {
            const xy = entry.slice(0, 2);
            marks[`${top.stdout.trim()}/${entry.slice(3)}`] = xy === "??" || xy.includes("A") ? "A" : xy.includes("U") ? "U" : xy.includes("D") ? "D" : "M";
          }
        }
        if (!this.current(context)) return;
        this.marks = marks; this.error = null; this.watch(cwd, cx);
      } catch (e) { if (this.current(context)) this.error = String(e); }
      finally { if (this.context === context) this.loading = false; cx.notify(); }
    });
  }

  toggle(path, cx) {
    if (this.folders.has(path)) {
      for (const folder of [...this.folders]) if (folder === path || folder.startsWith(path + "/")) {
        this.folders.delete(folder);
        this.entries.delete(folder);
      }
    } else {
      this.folders.add(path);
      if (!this.entries.has(path) && !this.pending.has(path)) {
        const context = this.context;
        this.pending.add(path);
        cx.spawn(async cx => {
          try { await this.loadFolder(path, context); }
          catch (e) { if (this.current(context)) this.error = String(e); }
          finally { if (this.context === context) this.pending.delete(path); cx.notify(); }
        });
      }
    }
    cx.notify();
  }

  // The open file as it stands: enough to save it after it's closed.
  snapshot() {
    if (!this.code || !this.edit) return null;
    return { ...this.edit, value: this.code.value() };
  }

  // Leaving a file: unsaved changes are saved; a conflict or error keeps them as a draft.
  leave() {
    const snap = this.snapshot();
    if (!snap || snap.value === snap.clean) return;
    this.drafts.set(snap.full, { value: snap.value, disk: snap.disk, conflict: null });
    saveText(snap.full, withEol(snap.value, snap.eol), snap.disk, { read: (p) => readTextFile(p), write: writeTextFile }).then(r => {
      if (this.drafts.get(snap.full)?.value !== snap.value) return; // reopened and changed since
      if (r.ok) { this.drafts.delete(snap.full); return; }
      if (r.conflict) this.drafts.get(snap.full).conflict = { disk: r.disk };
      notify({ title: "Unsaved changes kept", body: `${snap.name}: ${r.conflict ? "the file changed on disk" : r.error}. Open it again to save.`, level: "warning", timeout: 8000 });
    });
  }

  show(path, cx) {
    this.leave();
    this.code?.release(); this.code = null; this.file = path; this.fileError = null; this.markdown = null;
    this.edit = null; this.dirty = false; this.conflict = null; this.saveError = null; this.saving = false;
    if (!path || !cx) return;
    const context = this.context, root = this.root, on = this.on;
    cx.spawn(async cx => {
      try {
        const full = isWhole(path) ? path : `${root}/${path}`;
        const text = await readTextFile(full, { on });
        if (this.file !== path || !this.current(context)) return;
        if (text === null) { this.fileError = "This file is no longer available"; return; }
        if (text.includes("\0")) { this.fileError = "Binary file · no text preview"; return; }
        const t = theme(), ext = path.includes(".") ? path.split(".").pop() : "txt";
        const truncated = text.length > 400000, lock = readOnlyReason({ on, truncated });
        const draft = lock ? null : this.drafts.get(full);
        const shown = truncated ? text.slice(0, 400000) + "\n… (file truncated)" : draft?.value ?? text;
        if (isMarkdown(path)) this.markdown = truncated ? text.slice(0, 400000) + "\n\n… (file truncated)" : shown;
        this.code = EditorState.new({ language: LANG[ext] ?? ext, readonly: Boolean(lock),
          value: shown,
          font_family: settings().font_family, font_size: 12,
          syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6 } });
        this.lock = lock;
        if (!lock) {
          // `clean`: the editor's own text of what's on disk (it may turn \r\n into \n).
          const clean = draft ? text.replace(/\r\n/g, "\n") : this.code.value();
          this.edit = { full, name: path.split(/[\\/]/).pop(), disk: draft ? draft.disk : text, clean, eol: eolOf(text) };
          if (draft) {
            this.drafts.delete(full);
            this.conflict = draft.conflict ?? (draft.disk !== text ? { disk: text } : null);
            this.dirty = true;
          }
          const code = this.code;
          code.on("change", (_e, cx) => {
            if (this.code !== code) return;
            const dirty = code.value() !== this.edit.clean;
            if (dirty !== this.dirty) { this.dirty = dirty; cx.notify(); }
          });
        }
      } catch { if (this.file === path && this.current(context)) this.fileError = "Cannot preview this file (binary, too large, or unreadable)"; }
      finally { cx.notify(); }
    });
  }

  // Ctrl+S. `force`: the person chose Overwrite after a conflict.
  save(cx, force = false) {
    const snap = this.snapshot();
    if (!snap || this.saving || (!force && snap.value === snap.clean && !this.conflict)) return;
    const code = this.code, expected = force ? this.conflict?.disk ?? null : snap.disk;
    const text = withEol(snap.value, snap.eol);
    this.saving = true; this.saveError = null; cx.notify();
    cx.spawn(async cx => {
      const r = await saveText(snap.full, text, expected, { read: (p) => readTextFile(p), write: writeTextFile });
      if (this.code !== code) return;
      this.saving = false;
      if (r.ok) {
        this.edit.disk = text; this.edit.clean = snap.value; this.conflict = null;
        this.dirty = code.value() !== snap.value;
        if (this.markdown != null) { this.markdown = snap.value; this.mdVersion++; }
      } else if (r.conflict) this.conflict = { disk: r.disk };
      else this.saveError = r.error;
      cx.notify();
    });
  }

  // After a conflict: take what's on disk now, dropping the edits.
  reload(cx) {
    const disk = this.conflict?.disk;
    if (!this.code || !this.edit) return;
    if (disk == null) { this.conflict = null; cx.notify(); return; }
    this.code.set_value(disk);
    this.edit.disk = disk; this.edit.eol = eolOf(disk); this.edit.clean = this.code.value();
    this.conflict = null; this.dirty = false; this.saveError = null;
    if (this.markdown != null) { this.markdown = this.edit.clean; this.mdVersion++; }
    cx.notify();
  }

  rows(prefix, depth, out, t) {
    if (out.length >= TOTAL || depth > 40) return out;
    for (const entry of this.entries.get(prefix) ?? []) {
      if (out.length >= TOTAL) break;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name, open = this.folders.has(path), mark = this.marks[`${this.root}/${path}`];
      out.push(h_flex().id(`file-${path}`).h(28).flex_none().pl(8 + depth * 18).pr(8).gap(7).items_center().rounded(7).cursor_pointer().hover(s => s.bg(t.hover))
        .on_click((_e, cx) => entry.dir ? this.toggle(path, cx) : this.show(path, cx))
        .child(entry.dir ? svg(`mods/k-files/chevron-${open ? "down" : "right"}.svg`).size(12).flex_none().text_color(t.dim) : div().w(12).flex_none())
        .child(svg(`mods/k-files/${entry.dir ? "folder" : "file"}.svg`).size(14).flex_none().text_color(entry.dir ? t.muted : t[iconColor(entry.name)] ?? t.muted))
        .child(div().flex_1().min_w(0).truncate().child(entry.name))
        .when(Boolean(mark), el => el.child(div().text_size(11).text_color(mark === "A" ? t.ansi2 : mark === "D" || mark === "U" ? t.ansi1 : t.blocked).child(mark))));
      if (entry.dir && open) this.rows(path, depth + 1, out, t);
    }
    return out;
  }

  render(cx) {
    if (key() !== this.context?.key) this.refresh(cx);
    // k-files: a file another mod asked for; an old request (shared data outlives a restart) is not one.
    const ask = shared("k-files.open");
    if (ask && ask.at !== this.asked) {
      this.asked = ask.at;
      if (typeof ask.path === "string" && Date.now() - ask.at < 5000 && (ask.on ?? null) === (this.on ?? null)) { this.show(ask.path, cx); this.back = { path: ask.path, to: ask.back }; }
    }
    const t = theme();
    const chip = (id, text, onClick, color, bg) => div().id(id).flex_none().px(7).h(22).flex().items_center().rounded(5)
      .text_size(11.5).text_color(color ?? t.muted).bg(bg ?? t.raised ?? t.hover).cursor_pointer().hover(s => s.text_color(t.foreground))
      .on_click(onClick).child(text);
    const toggleMd = (_e, cx) => {
      // Back to Preview shows the text as it is in the editor, saved or not.
      if (this.source && this.code) { this.markdown = this.code.value(); this.mdVersion++; }
      this.source = !this.source; cx.notify();
    };
    const c = this.conflict;
    return v_flex().id("files").size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background).border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      // k-files: Ctrl+S (Cmd+S on macOS) saves the open file.
      .on_key_down((e, cx) => {
        const m = e.modifiers;
        if (e.key === "s" && (m.control || (window()?.platform === "macos" && m.platform)) && !m.alt && !m.shift && this.edit) {
          cx.stop_propagation(); this.save(cx);
        }
      })
      .child(h_flex().h(42).flex_none().px(14).gap(8).items_center().border_b(1).border_color(t.border)
        .when(Boolean(this.file), el => el.child(div().id("files-back").w(20).cursor_pointer().text_color(t.muted).on_click((_e, cx) => {
          const to = this.back?.path === this.file ? this.back.to : null;
          this.show(null); this.back = null; cx.notify();
          if (to) run("layout.select", { stack: "panel-body", child: to });
        }).child("←")))
        .child(div().font_semibold().child("Files"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_size(12).text_color(this.dirty ? t.foreground : t.dim)
          .child((this.dirty ? "● " : "") + (this.file ?? this.root?.split(/[\\/]/).pop() ?? "")))
        .when(Boolean(this.file && this.code && this.lock), el => el.child(div().flex_none().text_size(11).text_color(t.dim).child(this.lock)))
        // k-files: unsaved changes (Ctrl+S does the same).
        .when(Boolean(this.dirty && !c), el => el.child(chip("files-save", this.saving ? "Saving…" : "Save", (_e, cx) => this.save(cx), t.foreground)))
        // k-files: Markdown opens rendered; this switches to the text and back.
        .when(this.markdown !== null && this.markdown !== undefined && Boolean(this.code), el => el.child(chip("files-md-mode", this.source ? "Preview" : "Source", toggleMd))))
      // k-files: the file changed on disk since it was opened; nothing is overwritten unless asked.
      .when(Boolean(this.file && c), el => el.child(h_flex().id("files-conflict").flex_none().px(14).py(6).gap(8).items_center().border_b(1).border_color(t.border).bg(t.raised ?? t.hover)
        .child(div().flex_1().min_w(0).text_size(12).text_color(t.blocked).child(c?.disk == null ? "This file was deleted on disk. Your edits are not saved." : "This file changed on disk. Your edits are not saved."))
        .when(c?.disk != null, el => el.child(chip("files-reload", "Reload (drop my edits)", (_e, cx) => this.reload(cx), null, t.background)))
        .child(chip("files-overwrite", c?.disk == null ? "Save anyway" : "Overwrite", (_e, cx) => this.save(cx, true), null, t.background))))
      .when(Boolean(this.file && this.saveError), el => el.child(div().flex_none().px(14).py(6).text_size(12).text_color(t.blocked).border_b(1).border_color(t.border).child(`Couldn't save: ${this.saveError}`)))
      .when(!this.file, el => el.child(v_flex().id("files-tree").flex_1().min_h(0).overflow_y_scrollbar().p(6).children(this.rows("", 0, [], t))
        .when(Boolean(this.error) || !this.entries.get("")?.length, el => el.child(div().p(8).text_size(12).text_color(t.dim).child(this.error || (this.loading ? "Loading files…" : this.root ? "No files" : "No folder"))))
        .when(this.limited, el => el.child(div().p(8).text_size(11).text_color(t.dim).child("File list limited to 500 entries per folder and 5,000 total")))))
      .when(Boolean(this.file), el => el.child(!this.code ? div().p(12).text_color(t.dim).child(this.fileError || "Loading file…")
        : this.markdown != null && !this.source
          ? div().id("files-md").flex_1().min_h(0).overflow_y_scrollbar().px(18).py(14).text_size(13.5).line_height(1.55)
            .child(TextView.markdown(`files-md-${this.file}-${this.mdVersion}`, this.markdown).selectable(true))
          : Editor.new(this.code).flex_1().min_h(0)));
  }
}

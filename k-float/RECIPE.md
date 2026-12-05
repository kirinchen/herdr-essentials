# Float

Desktop windows for mods. A mod's own overlays are drawn inside the Herdr window; Float opens real system windows that stay on top of every other program and stay visible when Herdr is minimized, showing HTML you give them. It comes with **Note**, a sticky note on the desktop whose text is a Markdown file that you and your agents can both edit.

![Float](preview.png)

This file is the brief: enough to build Float from an empty folder. The files next to it are one build of it. If they don't work on your Herdr, or you want it different, build it again from here.

## What you see

- **Note:** a borderless, always-on-top window (280 × 220, pale yellow `#fff7c2`, system UI font, 14px) holding the text of `<App home>/data/k-note/note.md`. It can be dragged and resized, and its place and size are remembered. In Herdr, a small window "Note" (280px wide) is its switch: a line "On the desktop, always on top · N lines · data/k-note/note.md", a **Click-through** toggle (the mouse goes through the note to whatever is behind) and ×.
- **Float demo** (`mod.open` with `{ name: "k-float" }`): a counter window that shows the round trip between a mod and its page.
- Anything else a mod or a script opens: whatever HTML it gives, framed or not, with an optional opacity, a hover opacity, and a "collapsed" state that folds the window into a small button.

## How it behaves

- **The SDK** (`float.js`, copied into each mod that uses it, since a mod imports only from its own folder):
  `float.open({ id, html, data, x, y, width, height, topmost, frame, clickThrough, opacity, hoverOpacity, focus })` (`focus: true` brings the window to the front with the keyboard in its page, an `autofocus` field ready; the helper writes it back as false, so a later `true` asks again; without it a new window never takes the keyboard; `glideMs`: an update that changes `x` / `y` slides the window there over that many ms instead of jumping, and says `arrived` at the end, not `moved`), `float.update(id, { data | html | … })`, `float.close(id)`, `float.collapse(id)` / `float.expand(id)`, and `float.listen(cx, id, (event, cx) => …)` for `ready`, `message`, `moved`, `arrived`, `closed` (`by: "user" | "spec"`), `pick`. `k-float shot <file.png>` (Linux / X11) saves the whole desktop as a PNG (k-lens uses it). `pointer: true` in the spec: the page's `float.onPointer(fn)` gets `{ x, y }`, the mouse from the window's top-left corner wherever it is on the desktop (about 20 times a second while it moves). `float.yieldFocus()` in the page (Windows): right after the person clicked it, let another program take the foreground (k-chan brings Herdr to the front). `physical: true` in the spec: `x`, `y`, `width`, `height` are device pixels (screens.json also gives each screen's `px`, `py`, `pw`, `ph`, `scale`): to cover one screen exactly when the screens' scales differ (k-lens). `raise: n` in the spec: whenever the number changes, the window goes above the other always-on-top windows without taking the keyboard (k-chan stays over k-lens's mask this way). `float.onDrag(fn)` in the page: `fn({ dx, dy })` while the person drags the window, `fn(null)` when they let go. The helper also writes `<data>/k-float/screens.json`: the screens in logical pixels (`x`, `y`, `width`, `height`), primary first.
- **In the page:** `float.send(value)` reaches the mod as a `message`; `float.onData(fn)` receives `update(id, { data })` without reloading (typing isn't lost; changing `html` reloads); `data-float-drag` makes an element drag the window; `data-float-drag-click` does the same on a button (a 4px move drags, a release without moving clicks); `float.onCollapsed(fn)`.
- **The helper** (`tools/k-float`, Rust: `tao` + `wry`, the system webview) works from files, so an agent or a script can open windows without a mod: it watches `<App home>/data/k-float/windows/<id>.json` (a window per spec file; deleting the file closes it) and appends events to `events/<id>.jsonl`. One helper per App home; `start` launches it if needed, it exits after a while with no windows, and `stop` ends it. The file protocol is `doc/k-float-protocol.md` in this repo.
- **Note:** typing saves to `note.md`; when an agent or a script changes that file, the note follows. Closing either the Herdr switch or the note closes both.
- **Picking:** every window's page has a built-in element picker for agents. It turns on when the Pick package is open (a fresh flag file `data/k-float/pick`) or with Ctrl+F12 inside the window: an outline follows the pointer, a click copies `float=<id> | selector=… | tag=… | text=… | at=(x,y) in element … | window=W×H` and writes an event `{ type: "pick", locator }`. Esc leaves.

## Built from

- **Two mods**, `mods/k-float/` (`float.js`, the SDK; `main.js`, the demo) and `mods/k-note/` (`main.js` and its own copy of `float.js`); each `mod.json` has `"place": "none"` and a small `window` overlay (`key` set so it reopens where it was).
- **The helper**, `tools/k-float/` (Cargo project). The SDK looks for `<App home>/tools/k-float/target/release/k-float` (`.exe` on Windows). **No Rust needed:** each version is prebuilt on GitHub Releases (tag `k-float-v<version in Cargo.toml>`: `k-float-linux-x86_64`, `k-float-windows-x86_64.exe`, `k-float-macos-universal`). `bash tools/k-float/fetch.sh <App home>/tools/k-float` downloads the one for this machine and checks its SHA-256 against `tools/k-float/prebuilt.txt` in the repo (doing it by hand: download, compare with `prebuilt.txt`, put it at that path, `chmod +x`). Other platforms, or a version not released yet: build it with `cargo build --release` (Linux needs `libwebkit2gtk-4.1-dev` and `libgtk-3-dev`). The prebuilt Linux one needs the runtime libraries `libwebkit2gtk-4.1-0` and `libgtk-3-0` (Ubuntu 22.04 or newer); Windows uses WebView2, which Windows 10/11 has.
- **herdr:** `exec` (the helper's `start` / `stop`), `appHome()`, `watchFolder` (events), `window().platform`, `fs/promises` (spec files), `theme()`, `props()`, `closeOverlay`.
- **Programs it runs:** the helper only. It writes under `<App home>/data/k-float/` and, for Note, `data/k-note/note.md`.

## Watch out

- No helper, no windows: the mods say the helper is missing (fetch the prebuilt one, or build it).
- Windows can't replace a running `.exe`: stop the helper before rebuilding it.
- On Linux under X11 without a compositor, borderless transparency and click-through depend on the window manager; Xvfb draws the windows but some screen grabbers don't see them (`ffmpeg -f x11grab` does).
- Keep every copy of `float.js` identical to `mods/k-float/float.js`.
- Pages are your own HTML: treat `data` from agents as text, not markup.

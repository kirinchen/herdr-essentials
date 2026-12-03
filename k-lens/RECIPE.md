# Lens

A **Capture** button for any layout, next to Attach: it freezes the whole desktop, you drag a box over the part you mean, mark it up (pen, box, arrow, four colors), and Enter pastes the PNG's path into the focused terminal, the way Attach does. Claude Code turns a pasted image path into an image. Like LINE's screen capture, for handing an agent "this, here".

This file is the brief: enough to build Lens from an empty folder. The files next to it are one build of it.

## What you see

- One block, 28px high, about 90px wide: magnifier icon + "Capture", same look as Attach, shown while a terminal has focus. Tooltip: "Capture part of the screen, mark it up, paste it into the terminal".
- Pressed: a borderless, always-on-top window over every screen showing the desktop as it was, dimmed, with "拖一個框 · Enter 完成 · Esc 取消" at the top.
- While choosing: a magnifier next to the mouse (the pixels around it at 4×) and the box's size in pixels.
- After a box: the inside is clear, a toolbar under it: ⬚ choose again, ✎ pen, ▭ box, ↗ arrow, four color dots, ↶ undo, ✕ cancel, ✓ done. The box tool is picked when the box is drawn.
- A character from k-chan gets a 🔍 in its top line: the capture's path goes into the character's text box, for you to add a question and press Enter.

## How it behaves

- Enter / ✓: the box at full resolution, marks included, saved as `herdr-lens-YYYYMMDD-HHMMSS.png` in the temp folder; its path is pasted (quoted like a file drop) without Enter. No box: the whole desktop.
- Esc / ✕ / closing the window: nothing. Right-click: undo the last mark (no marks: cancel). Ctrl+Z undo; S / P / R / A pick a tool.
- A terminal on another machine gets a copy first (`hc put`), like Attach.
- Command for a key: `k-lens.capture`.

## Built from

- **The mod**, `mods/k-lens/`: `main.js` (the block, the command, pasting), `lens.svg`, `mod.json` (`"place": "none"`).
- **The capture program**, `tools/k-lens/lens.mjs` (Node 18+, no packages), installed at `<App home>/tools/k-lens/`: `node lens.mjs capture --home <App home>` takes the screenshot, opens `page.html` as the k-float window `k-lens` (the screenshot in its data, sized to the screens in k-float's `screens.json`), waits for `{ png }` or `{ cancel }`, prints the saved path (exit 0) or nothing (exit 1).
- **Screenshot:** Linux `k-float shot <file>` (gdk, X11), Windows PowerShell `CopyFromScreen` over the virtual screen (DPI-aware), macOS `screencapture -x`.
- **k-float** has to be built (`./install.sh`).
- **Layout:** `{ "id": "lens", "type": "block", "content": { "mod": "k-lens" }, "size": { "px": 90 } }`; `./install.sh` puts it left of `k-attach` in k-main.

## Watch out

- Wayland: `k-float shot` can't read the screen there; the button says so.
- The screenshot travels to the page as a data URL: a very large desktop (several 4K screens) makes it slow to open.
- Windows and macOS: written for them, not tried there.

# Screen

A **看畫面** button (an eye icon) for any layout, left of Capture. Capture hands the agent one picture; this lets the agent in the focused terminal look at, and operate, a program you click, through [VoiceType](https://github.com/kirinchen/voicetype) (Windows).

## How it behaves

- Pressed: every screen dims and what is under the mouse is framed. Click a program (the agent can see and operate it), or Herdr / a terminal / the desktop (one picture of that screen, look only). Esc: nothing happens.
- Then a note with one command is pasted into the focused terminal, without Enter. Type your question after it and send.
- VoiceType says in a notification what was lent.
- It ends when the agent says it is done, after a while unused, or from VoiceType's tray menu.
- A shell, or an agent on a machine that can't ssh to this one: a notification says why, nothing is pasted.
- Speaking: press VoiceType's `Alt+O` with Herdr in front, pick the program to show, speak; the words go to the focused terminal and are sent.
- Command for a key: `k-screen.lend`. Off Windows the block is empty.

## Built from

- `mods/k-screen/`: `main.js`, `screen.svg`, `mod.json` (`"place": "none"`).
- `%LOCALAPPDATA%\voicetype\vtscreen.cmd - lend <terminal>`, written by VoiceType when it starts: prints the note (exit 0) or the reason (exit 1). VoiceType refuses unless Herdr is the window in front, so an agent can't press it for you.
- **Layout:** `{ "id": "screen", "type": "block", "content": { "mod": "k-screen" }, "size": { "px": 34 } }`; `./install.sh` puts it left of `k-lens` in k-main on Windows.

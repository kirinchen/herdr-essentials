# Agent-chan

A character on your desktop that tells you when an agent is done. When a terminal's agent goes from working (or blocked) to done, a small always-on-top window (k-float) walks up to the top of the screen: the character waves and says the agent's own short reply, out loud if you like. Click its name to go to that agent; feed it 🐟, pet it ✋, poke it, drag it around; 🔍 captures part of the screen for that agent (Lens). It levels up as you work: replies, commits, merges, fish and pets all give experience. A **Chan** button calls it back. Comes with a cat drawn entirely in code (SVG, synthesized meows and purrs); character packs (states, animation frames, voice) are yours to make — this mod ships no other models or animations.

Design notes: `doc/k-chan-design.md`.

## Turn it on per Space

Off by default. In the Spaces sidebar (vscode-layout's `k-spaces`), right-click a Space:

- **Show Chan** (when on) — call the character's window back after it closed: where it was, in the agent's state now, no walk (`watch.mjs show --space ID --here`).
- **Enable Chan / Disable Chan** — watch this Space's agents (terminals whose folder is in the Space's folder). Enabling starts the watcher if it isn't running.
- **Chan config…** — this Space's settings window: on/off, background color, background opacity, character opacity, fade while covered (off by default), a box that hands a request to the Space's agent (see below), and each state's animation (WebP / PNG / GIF; frames + fps for a one-row strip), voice (OGG / WAV / MP3 / M4A, up to 4 MB) and lines; add your own states, ▶ preview one in the character window. Files go to `<App home>/data/k-chan/spaces/<id>/`.

Right-clicking the character opens the same window for its Space. A Space on another machine works too: this computer's watcher sees its terminals through `hc` (`back/t7`) and the character pops up on this screen. The menu runs `node <App home>/tools/k-chan/watch.mjs --home <App home> enable|disable|config --space <id> --name <name> --path <folder>`, so `node` has to be on the App's PATH.

## What you see

- One borderless, always-on-top window per Space, 260 × 340: bottom-right of the screen the first time (the next Space's goes to its left), then wherever you last dragged that Space's window. At most 3 open (`config.json` `window.max`); a new one closes the one that popped up longest ago.
- Top line: a status dot, the terminal's name (click it: Herdr shows that agent and comes to the front; the character stays), 🔊 (mute), – (hide: the window goes until the next pop-up or **Show Chan**; to stop it for good, **Disable Chan** or untick 啟用 in Chan config).
- A speech bubble with the line, and "還有 N 個也做完了" when more than one finished.
- The character pops in, waves, and talks: the agent's own sound file (`state … --voice`), else the state's voice file, else a text-to-speech command if you set one, else a babble made from the line (the webview has no text-to-speech).
- Below, three buttons:
  - **🔍 放大鏡** (with k-lens installed): capture part of the screen and mark it up; the PNG's path is pasted into that terminal, no Enter (copied to the terminal's machine first when it is another one), for you to add a question. While you pick, the character stays over k-lens's mask (k-float `raise`) and plays its state `hunt`.
  - **🐟 餵食**: a fish flies into its mouth; it plays `eat`.
  - **✋ 摸摸**: a hand strokes its head; it plays `pet`.
  - A character without one of those states hops and says its line.

## How it behaves

- Already-done terminals stay quiet when the watcher starts; only new finishes pop up.
- **Notify states** (built in: `done` and `blocked`; the config window's 通知 box, `set-state NAME --notify on|off`): the window walks from its place to the top middle of that screen (`config.json` `notify.place`: `top` | `center`), stays `notify.seconds` (6), shows idle and walks back. Walking plays the state `move` (art facing right; walking left mirrors it); a character without one hops along. Drag it during the walk and it stays where you put it.
- Click the character: it reacts (state `poke`: the cat jumps, 「喵!?」); the window stays. Click the terminal's name to have Herdr show that agent (`herdr-app do agent.focus`, then Herdr's window to the front: on Windows the page gives up the foreground first, k-float `float.yieldFocus()`).
- Look at the terminal some other way (its status goes done → idle) and the window goes by itself.
- Drag the character to move the window (a release without moving is a click). While dragged it plays the state `drag` (art facing right, mirrored when going left); without one, it swings. Picked up, it says one of `drag`'s lines (with its voice file when they pair up): "put me down!".
- **Petting:** rest the mouse on a character that has a state `pet` and it plays that and says one of its lines (the cat purrs); move away and it goes back.
- The character leans toward the mouse wherever it is on the desktop; an SVG character's eyes and head follow it (the page sets `--gx` / `--gy`, -1…1, for its CSS); while idle, a character with states `look-left` / `look-right` / `look-up` / `look-down` plays the one facing it (a missing left / right is the other mirrored). `config.json` `window.gaze: false` turns it off.

## Built from

- **The watcher**, `tools/k-chan/watch.mjs` (Node 18+, no packages): follows `hc events`, re-reads `hc ls --json` on every change (and every 15 s), and writes one k-float window spec per Space, `<App home>/data/k-float/windows/k-chan-w-<space>.json`. Reads those windows' events for clicks and typing. Logic it can test without the outside world is in `lib.mjs` (`tests/k-chan.test.js`).
- **The page**, `tools/k-chan/page.html`: the placeholder character (SVG), the wave, the babble voice (WebAudio).
- **k-float**: its helper program, prebuilt on GitHub Releases, so no Rust is needed: `bash k-float/tools/k-float/fetch.sh <App home>/tools/k-float` (checks the SHA-256; `./install.sh` does it too). Only a platform without a prebuilt one needs `cargo` (see `k-float/RECIPE.md`).

```sh
node <App home>/tools/k-chan/watch.mjs start     # background; stop / run (foreground) / show NAME [--space ID] (try it once)
```

## Your character

`<App home>/data/k-chan/config.json`:

```json
{ "character": "<id>", "voice": { "volume": 0.8, "when": "all" },
  "window": { "opacity": 1, "hoverOpacity": 1 }, "overrideMinutes": 10,
  "spaces": { "<space id>": { "name": "my-app", "path": "/work/my-app", "enabled": true,
              "background": "#fdf6ff", "bgOpacity": 0.85, "charOpacity": 1, "fadeBehind": false, "states": { "testing": { "describe": "…", "anim": { "file": "anim-testing.webp", "frames": 6 } } } } } }
```

**Which character a Space shows**, the first found of:

1. **The Space's repo:** `<Space folder>/.k-chan/character.json` (same format as below; its files next to it, e.g. `.k-chan/anim/`, `.k-chan/voice/`). The character travels with the repo: every machine that pulls it gets it, and the repo's own agent can change it. A Space on another machine: the watcher copies that `.k-chan/` over (`hc exec --on <machine> -- node -e …`, needs `node` there) into `data/k-chan/repo-cache/<space>/`, checked at most once a minute. Anything in a public repo is public.
2. **The Space's choice:** `spaces.<id>.character` (the config window's 角色 list: the folders in `characters/`).
3. `character` in `config.json`, for every Space.
4. The placeholder drawing.

Your own settings for the Space (on/off, background, opacity, states changed in the config window) go over whichever it is, and stay in App home; the config window never writes into a repo.

`spaces` is written by the Space menu and the config window; a Space's `states` go over the character's, field by field. The k-float window is see-through where the page paints nothing (k-float `transparent`): the page paints the Space's background at `bgOpacity` and the character at `charOpacity`. `fadeBehind` fades the whole window to 0.35 while the window you work in is under it. On Linux, WebKitGTK piles a half-clear page up to solid where it repaints, so there the whole window fades to `bgOpacity` instead (`K_CHAN_TRANSPARENT=1` forces the real thing). An older Space `opacity` counts as `bgOpacity`.

### Letting the Space's agent change it

`watch.mjs get | set | set-state` read and change the settings of the Space the current folder is in (or `--space`), with the same checks as the config window: `set --background "#dbeafe" --bg-opacity 70 --char-opacity 100 --fade-behind off`, `set-state testing --describe … --popup off --lines 'a\nb' --anim art.webp --frames 8 --fps 12 --voice v.ogg`, `--unset anim|voice`, `--remove`. The k-chan skill teaches agents to use them. The config window's "請 agent 幫你設定" box types the request into the Space's agent (`hc send`, idle / done ones first); an agent on another machine gets the command as `hc exec --on <this machine> -- node …/watch.mjs … --space <id>` (files then come from the config window).

`<App home>/data/k-chan/characters/<id>/character.json` works like an animator:

```jsonc
{
  "map": { "working": "busy" },                 // herdr status → state (else the same name)
  "states": {                                   // idle / working / blocked / done always exist; add your own
    "busy":    { "anim": { "file": "anim/busy.webp", "frames": 8, "frameWidth": 96, "frameHeight": 120, "fps": 8 } },
    "testing": { "describe": "running tests", "lines": ["{name} is testing…"], "anim": "anim/testing.webp" },
    "error":   { "describe": "broken, needs a human", "popup": true, "voice": ["voice/oops.ogg"] },
    "cheer":   { "anim": { "file": "anim/cheer.webp", "frames": 8, "frameWidth": 96, "frameHeight": 120, "loop": false } }
  },
  "transitions": [ { "from": "*", "to": "done", "via": "cheer", "exitAfter": 2 } ]
}
```

- `anim`: a WebP (or PNG) sprite sheet, frames left to right then the next row; or just a file name for an image that animates by itself (animated WebP), or an SVG animated with CSS (put into the page, so it can use `var(--gx)` / `var(--gy)` to look at the mouse; scripts, links and outside resources are stripped). No anim: the placeholder drawing.
- `popup`: entering the state pops the window up (built in: only `done`).
- `transitions`: play `via` once on the way (`from: "*"` is any state), for `exitAfter` seconds or its frames.
- `lines` (`{name}` is the terminal), `voice` (files in that folder, picked at random), `describe` (what agents read). **Recorded lines:** when a state has as many `voice` files as `lines`, line *i* is said with file *i*. A line an agent sends (`state … --line`) is never said with a recorded file (TTS or babble instead).

Keep characters, animations and voices out of this repo unless their license allows it.

### Asking an agent to make one

The `k-chan` plugin's second skill, `k-chan-make`, has the Space's agent make a whole character when you ask ("make me a shiba as my agent-chan"): the four states' animations, lines, `character.json`, then `watch.mjs add-character FOLDER --id ID --use` checks the pack (files there, image / sound types, 4 MB each, paths inside the folder), copies it to `characters/<id>/`, puts it on the Space, and `show --here` pops it up. `watch.mjs characters` lists what is installed; `set --character ID` (or `none`) switches. Three routes, the agent says what each costs before starting:

- **2D by code** (SVG + CSS, the default): free, minutes, no keys. The way the cat is made.
- **AI video** (image-to-video, first and last frame the same picture so it loops; cut out with rembg; an animated WebP): with your own API key, about $0.25 a 5-second clip. Natural motion; it may add things you didn't ask for.
- **Unity**: your Unity and your own models and animations, rendered frame by frame over black and white (alpha from the difference) into sprite sheets. **k-chan comes with no models or animations**; store assets usually only let you share the rendered result.

### The built-in cat

`k-chan/characters/cat/make.mjs` makes a whole character by code, no images or recordings: an orange cat whose states are SVGs animated with CSS (idle, working on a tiny laptop, blocked with a question mark, done waving, move hopping, drag scruffed and kicking, pet purring, eat chewing a fish, poke startled, hunt crouched and wiggling), and whose sounds are synthesised (meows short and long, a questioning meow, a trill, chirps, chattering at prey, munching, a scared yowl, a hiss, purring). `./install.sh` writes it to `<App home>/data/k-chan/characters/cat/`; pick 「cat」 in a Space's config window (a repo's own `.k-chan/` still comes first). `sounds/` there has each sound on its own.

### A real voice

`config.json` `voice.tts` runs a text-to-speech program for each line (no shell; `{text}` and `{out}` are filled in; results are cached in `data/k-chan/tts/`). For example, with [edge-tts](https://github.com/rany2/edge-tts) installed (free, uses Microsoft's online voices):

```json
"voice": { "tts": { "command": ["edge-tts", "--voice", "zh-TW-HsiaoChenNeural", "--text", "{text}", "--write-media", "{out}"], "ext": "mp3" } }
```

Piper (offline) or any program that writes an audio file works the same way.

## Levels

A character with `"levels": true` in its `character.json` (the cat) gains experience per Space: a reply done (talk) +10, a commit +20, a merge +40 (the Space's repo HEAD, checked every 20 s; another machine's over `hc exec`), 🐟 +5, petting +3 (at most once per 4 s / 8 s). From level n to n+1 takes 40 + 20n. The window shows a bar over the buttons, "+10 對話" rising, and at a new level LEVEL UP with sparkles and a little fanfare. Kept in `<App home>/data/k-chan/levels.json`.

## Full-body characters

A character whose `idle` frames are over 1.15 times as high as wide (`frameHeight` / `frameWidth`, e.g. 256×336) gets a taller window, 260×460 instead of 260×340: the extra height all goes to the character. A window changing size keeps its bottom edge.

## The agent's short reply

When a terminal pops up done, the bubble shows the agent's own short reply for that turn (its "slug") instead of the state's stock line, and the voice says it (text-to-speech when set; a character with `"sounds": true` in its `character.json`, like the cat, says any line with one of the state's sounds).

- The k-chan plugin's `Stop` hook (`tools/k-chan/slug.mjs`) keeps the first sentence of each reply (markdown taken out, at most 40 characters) in `<App home>/data/k-chan/slugs/<terminal>.json` on the agent's machine. A watcher on another machine reads it from there (`hc exec`).
- `watch.mjs say "…"` sets it by hand for this turn (the hook keeps it).
- Said in a voice of its own: on the **agent's** machine, `config.json` `voice.slugTts` — `{ "command": [prog, …args with {text} / {out} / {who}], "ext": "wav", "who": "moni" }` (`{who}`: the repo's `.k-chan/character.json` `"tts"`, else `who`). The hook (and `say`) make the recording in the background next to the slug; the character shows the line at once and says it when the recording arrives (the watcher checks every 3 s, for 90 s). Each update while it walks keeps the line it popped up with.
- Each slug is shown once, within 15 minutes; otherwise the stock line.

## Agents can say what they are doing

An agent in a herdr-core terminal can put its terminal in one of the character's **own** states for a while (until herdr-core's status changes, or `overrideMinutes`):

```sh
node <App home>/tools/k-chan/watch.mjs states                    # what this character has
node <App home>/tools/k-chan/watch.mjs state testing [--line "…"] [--voice say.mp3] # names it doesn't define are refused; --voice: its own recording of the line
node <App home>/tools/k-chan/watch.mjs state --clear
```

The terminal is `$HC_TERMINAL_ID`. Claude Code: install the `k-chan` plugin from this repo's marketplace (`/plugin install k-chan --marketplace kirinchen/herdr-essentials`); its skill tells the agent when to use it. Other agents: put the same few lines in `AGENTS.md`.

## Watch out

- Not a mod of its own yet: the Space menu (k-spaces) starts the watcher when you enable a Space; after a reboot, opening the menu doesn't — run `start` or enable again.
- With no character set, the character is a placeholder drawing. VRM (3D) is planned as the other choice next to 2D sprites.
- Windows: written for it, not tried there.

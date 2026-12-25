# Links

A side panel page that lists what the conversation in front of you is about: every web link that came up, and every file that was changed or mentioned, newest first. Click one to open it. The agent has nothing to do for it: no skill, no plugin, no tokens.

This file is the brief: enough to build Links from an empty folder. The files next to it are one build of it.

## What you see

- A page "Links" in the side panel, next to Files and Changes, for the focused terminal's Claude Code conversation. Rows: a link or file icon, a title (the Markdown link's text, else the address, or the file's name), a dim second line (address or folder), `edited` for files that were changed, and how long ago.
- On top: All / Files / URLs, `+ output` (also links that were only in a tool's output: search results, logs), and a filter field (words in any order).
- Click: a link opens in the browser. Pictures, PDF, video, audio and Office files open in the system's program; from another machine they are copied here first (50 MB at most). Everything else opens in Files (`k-files`), whose `←` comes back to Links. Never a program or a script: those are shown as text.
- Right click copies the address or path.

## How it behaves

- **Sorting:** a file by when it was last changed on disk; a link by when it was last said (a tool printing it again doesn't count).
- **What counts:** links and paths in what the person and the agent wrote (not system reminders, not summaries); files the agent wrote or edited with its tools, its helpers' too; files named in a shell command and changed since. A mentioned path is listed only if the file is there. A bare link ends at the first Chinese, Japanese or Korean letter unless that starts a name in a deeper folder (`https://host/docs/<name>`).
- It reads while it is shown: at once when the terminal changes, then every 10 seconds.

## Built from

- `mods/k-links/main.js`: the panel. `links.js`: `SCRIPT`, run with `node -e` on the terminal's machine (`exec` with `on`), and `FETCH`, run here to bring a remote file.
- The conversation: `hc get <terminal> --json` gives the program's pid, `~/.claude/sessions/<pid>.json` its session id, and `~/.claude/projects/*/<session id>.jsonl` is the conversation (`<session id>/subagents/*.jsonl` the helpers').
- Those files reach hundreds of MB. What was found and how far it was read is kept in `~/.cache/k-links/<session id>.json` (only the owner can read it; gone after 30 days without a change), so only the first look reads all of it: 290 MB took under 2 s, the next look 0.1 s.
- **Layout:** `{ "id": "links", "type": "block", "content": { "mod": "k-links" } }` in the stack `panel-body`. `k-status` shows its button when that is there. Opening in Files: `setShared("k-files.open", { path, on, at, back })`.

## Limits

- Claude Code only. `node` is needed on the terminal's machine.
- A file a command made without naming it isn't found.
- The conversation file is Claude Code's own format, not a documented one: a new version may need a change here.

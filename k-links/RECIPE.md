# Links

A side panel page that lists what the agent in front of you wants you to open: the PR to merge, the file to look at, each with what to do there. Click one to open it, ✓ when it is done. A second view has every link and file of the conversation.

This file is the brief: enough to build Links from an empty folder. The files next to it are one build of it.

## What you see

- A page "Links" in the side panel, next to Files and Changes, for the focused terminal's Claude Code conversation. Rows: a link or file icon, a title (the Markdown link's text, else the address, or the file's name), a dim second line (address or folder), `edited` for files that were changed, and how long ago.
- **For you**, the first view: only what the agent handed over, a row for each thing: its name, and below it what to do. ✓ puts a row away (`Show 2 done` has them, ↺ puts one back); handed over again, it is back. Without any 👉 line it is empty: what an agent merely mentions is only in All.
- Next to it: All / Files / URLs, every link and file of the conversation (Claude Code only), with `+ output` (also links that were only in a tool's output: search results, logs), and a filter field (words in any order).
- Click: a link opens in the browser. Pictures, PDF, video, audio and Office files open in the system's program; from another machine they are copied here first (50 MB at most). Everything else opens in Files (`k-files`), whose `←` comes back to Links. Never a program or a script: those are shown as text.
- Right click copies the address or path.

## The 👉 lines

An agent hands something over by ending its reply with a line `👉 <what it is> — <what to do> <address or absolute path>`. That is plain text, so it works with any agent and reads well without the panel. `tools/k-links/rule.md` is the rule they get; `setup.mjs` puts it where each one looks: a Claude Code plugin with a SessionStart hook, a marked block in `~/.codex/AGENTS.md` and in `~/.gemini/GEMINI.md` (Gemini CLI, Antigravity). It has to be on the machine the agent runs on, and holds for sessions started after that.

- One row for each thing: a pull request's or issue's pages and comments are one, a page's anchors too, a file is its path. The newest words win.
- Claude Code: from its conversation file, not from code blocks. Any other program: from its terminal (`hc read`, screen and 3000 lines of history); a line the terminal cut is put together again.
- ✓ is kept in the shared key `k-links.done`: conversation → thing → what was put away.

## How it behaves

- **Sorting:** For you by when it was handed over (off a terminal: when it was first seen here). In the other views a file by when it was last changed on disk; a link by when it was last said (a tool printing it again doesn't count).
- **What counts:** links and paths in what the person and the agent wrote (not system reminders, not summaries); files the agent wrote or edited with its tools, its helpers' too; files named in a shell command and changed since. A mentioned path is listed only if the file is there. A bare link ends at the first Chinese, Japanese or Korean letter unless that starts a name in a deeper folder (`https://host/docs/<name>`).
- It reads while it is shown: at once when the terminal changes, then every 10 seconds.

## Built from

- `mods/k-links/main.js`: the panel. `links.js`: `SCRIPT`, run with `node -e` on the terminal's machine (`exec` with `on`), and `FETCH`, run here to bring a remote file.
- The conversation: `hc get <terminal> --json` gives the program's pid, `~/.claude/sessions/<pid>.json` its session id, and `~/.claude/projects/*/<session id>.jsonl` is the conversation (`<session id>/subagents/*.jsonl` the helpers').
- Those files reach hundreds of MB. What was found and how far it was read is kept in `~/.cache/k-links/<session id>.json` (only the owner can read it; gone after 30 days without a change), so only the first look reads all of it: 290 MB took under 2 s, the next look 0.1 s.
- **Layout:** `{ "id": "links", "type": "block", "content": { "mod": "k-links" } }` in the stack `panel-body`. `k-status` shows its button when that is there. Opening in Files: `setShared("k-files.open", { path, on, at, back })`.

## Limits

- An agent can forget a line. It is then in All.
- A program that clears its own history (a full-screen one) shows only the lines that were seen while Links was open.
- The views All / Files / URLs: Claude Code only. `node` is needed on the terminal's machine.
- A file a command made without naming it isn't found.
- The conversation file is Claude Code's own format, not a documented one: a new version may need a change here.

// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { SCRIPT, FETCH, encodeJob, pick, describe, ago, opensIn, same, once, stamp, forYou, keepSeen } from "../k-links/mods/k-links/links.js";

test("scripts travel as one argument on Windows: no double quotes", () => {
  assert.equal(SCRIPT.includes('"'), false);
  assert.equal(FETCH.includes('"'), false);
  assert.ok(SCRIPT.length < 22000);
});

test("SCRIPT: links and files of a conversation, then only what was added", { skip: process.platform === "win32" }, () => {
  // Not in the temp folder: files there, named only by commands, are left out.
  const home = fs.mkdtempSync(path.join(os.homedir(), ".k-links-test-"));
  try {
    const work = path.join(home, "work"), claude = path.join(home, ".claude"), id = "11111111-2222-3333-4444-555555555555";
    for (const d of [work, path.join(work, "doc"), path.join(claude, "sessions"), path.join(claude, "projects/p", id, "subagents")]) fs.mkdirSync(d, { recursive: true });
    const long = Date.now() - 86400000;
    for (const f of ["a.js", "doc/說明.md", "b.txt", "read.txt", "helper.js"]) fs.writeFileSync(path.join(work, f), "x");
    fs.utimesSync(path.join(work, "read.txt"), new Date(long - 1e6), new Date(long - 1e6)); // named by a command, not changed since
    fs.writeFileSync(path.join(claude, "sessions/77.json"), JSON.stringify({ sessionId: id }));
    const log = path.join(claude, "projects/p", id + ".jsonl");
    let n = 0;
    const line = (type, content, more = {}) => JSON.stringify({ type, timestamp: new Date(long + ++n * 1000).toISOString(), cwd: work, message: { role: type, content }, ...more }) + "\n";
    const say = (text) => line("assistant", [{ type: "text", text }]);
    fs.writeFileSync(log,
      line("user", "看 https://a.example/x這個,https://a.example/文 https://a.example/d/說明.md,還有(https://a.example/wiki/A_(b))。<system-reminder>https://hidden.example/</system-reminder>")
      + say("開好了:[PR #5](https://git.example/pull/5) 與 [說明](doc/說明.md),`a.js:12` 改好,`沒有/這個.js` 不在。範本 https://x.example/{id}")
      + line("assistant", [{ type: "tool_use", name: "Edit", input: { file_path: path.join(work, "a.js") } }])
      + line("assistant", [{ type: "tool_use", name: "Bash", input: { command: `cd ${work} && echo hi > b.txt; cat read.txt` } }])
      + line("user", [{ type: "tool_result", content: "see https://tool.example/1 and https://git.example/pull/5" }])
      + line("user", "https://summary.example/", { isCompactSummary: true })
      + '{"type":"assistant","half');
    fs.writeFileSync(path.join(claude, "projects/p", id, "subagents/agent-1.jsonl"),
      line("assistant", [{ type: "text", text: "https://helper.example" }, { type: "tool_use", name: "Write", input: { file_path: path.join(work, "helper.js") } }]));
    const ask = (pid = 77) => JSON.parse(execFileSync(process.execPath, ["-e", SCRIPT, encodeJob({ pid })], { env: { ...process.env, HOME: home, CLAUDE_CONFIG_DIR: claude, XDG_CACHE_HOME: path.join(home, "cache") }, encoding: "utf8" }));
    const list = (r) => Object.fromEntries(r.items.map((i) => [i.at.replace(work + "/", ""), i.from]));
    const first = ask();
    assert.deepEqual(list(first), {
      "https://a.example/x": "said", "https://a.example/": "said", "https://a.example/d/說明.md": "said", "https://a.example/wiki/A_(b)": "said", "https://git.example/pull/5": "said", "https://tool.example/1": "tool",
      "doc/說明.md": "said", "a.js": "edit", "b.txt": "edit", "helper.js": "edit",
    });
    const pr = first.items.find((i) => i.at.endsWith("pull/5"));
    assert.equal(pr.title, "PR #5");
    assert.equal(pr.time, long + 2000, "when it was said, not when a tool printed it");
    assert.deepEqual(first.items.map((i) => i.time), first.items.map((i) => i.time).sort((a, b) => b - a), "newest first");
    // The half line is finished, another one comes; the rest is not read again.
    fs.writeFileSync(log, fs.readFileSync(log, "utf8").replace('{"type":"assistant","half', say("https://late.example/1") + say("https://late.example/2")));
    const second = list(ask());
    assert.equal(second["https://late.example/1"], "said");
    assert.equal(second["https://late.example/2"], "said");
    assert.equal(Object.keys(second).length, Object.keys(list(first)).length + 2);
    // Written over with something shorter: from the start.
    fs.writeFileSync(log, say("https://new.example/"));
    assert.equal(list(ask())["https://a.example/x"], undefined);
    assert.deepEqual(ask(999999999), { none: true });
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test("pick, describe, ago", () => {
  const items = [{ kind: "file", at: "/w/a.js", from: "edit" }, { kind: "url", at: "https://g.example/pull/5", title: "PR #5", from: "said" }, { kind: "url", at: "https://t.example", from: "tool" }];
  assert.equal(pick(items).length, 2);
  assert.equal(pick(items, { tools: true }).length, 3);
  assert.deepEqual(pick(items, { kind: "url", query: "pr PULL" }).map((i) => i.title), ["PR #5"]);
  assert.deepEqual(pick(undefined), []);
  assert.deepEqual(describe(items[0]), { name: "a.js", where: "/w" });
  assert.deepEqual(describe({ kind: "file", at: "C:\\w\\a.js" }), { name: "a.js", where: "C:\\w" });
  assert.deepEqual(describe(items[1]), { name: "PR #5", where: "g.example/pull/5" });
  assert.equal(describe({ kind: "url", at: "https://www.a.example/%E8%AA%AA/" }).name, "a.example/說");
  assert.deepEqual([0, 59, 3600, 172800].map((s) => ago(0, s * 1000)), ["now", "now", "1h", "2d"]);
});

test("opensIn: only what shows something goes to the system", () => {
  assert.equal(opensIn("/a/b.PNG"), "app");
  for (const f of ["run.exe", "a.sh", "a.bat", "x.desktop", "a.html", "a.md", "a.png.exe"]) assert.equal(opensIn(f), "text", f);
});

test("SCRIPT: 👉 lines, and what the replies end on", { skip: process.platform === "win32" }, () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "k-links-test-"));
  try {
    const work = path.join(home, "work"), id = "11111111-2222-3333-4444-555555555555", log = path.join(home, "projects/p", id + ".jsonl");
    for (const d of [path.join(work, "a b"), path.join(home, "sessions"), path.dirname(log)]) fs.mkdirSync(d, { recursive: true });
    for (const f of ["SPEC.md", "a b/說明.md"]) fs.writeFileSync(path.join(work, f), "x");
    fs.writeFileSync(path.join(home, "sessions/77.json"), JSON.stringify({ sessionId: id }));
    let n = 0;
    const line = (type, text) => JSON.stringify({ type, timestamp: new Date(++n * 1000).toISOString(), cwd: work, message: { content: [{ type: "text", text }] } }) + "\n";
    const ask = () => JSON.parse(execFileSync(process.execPath, ["-e", SCRIPT, encodeJob({ pid: 77 })], { env: { ...process.env, CLAUDE_CONFIG_DIR: home, XDG_CACHE_HOME: path.join(home, "cache") }, encoding: "utf8" }));
    fs.writeFileSync(log, line("user", "👉 mine https://not.example/") + line("assistant", "先看 https://middle.example/") + line("assistant", `好了,見 https://end.example/。\n\n\`\`\`\n👉 範例 — x https://fence.example/\n\`\`\`\n
👉 PR #74 — 要 merge https://github.com/o/r/pull/74
- 👉 **[SPEC](SPEC.md)** — 看第 3 節
👉 說明:看一下 \`${work}/a b/說明.md\`
👉 不在的檔 ${work}/none.md
👉 沒有連結的一句話`));
    const first = ask(), at = (r) => r.marks.map((m) => [m.title, m.note, m.at.replace(work + "/", "")]);
    assert.deepEqual(new Set(at(first).map(String)), new Set([["PR #74", "要 merge", "https://github.com/o/r/pull/74"], ["SPEC", "看第 3 節", "SPEC.md"], ["說明:看一下", null, "a b/說明.md"]].map(String)));
    const replies = () => ask().items.filter((i) => i.reply).map((i) => i.at);
    assert.ok(replies().includes("https://end.example/"));
    assert.ok(!replies().includes("https://middle.example/"));
    // More work in the same turn: the earlier text was not the reply after all.
    fs.appendFileSync(log, line("assistant", "👉 PR #74 — 改好了,再看一次 https://github.com/o/r/pull/74/files"));
    assert.ok(!replies().includes("https://end.example/"));
    fs.appendFileSync(log, line("user", "ok") + line("assistant", "https://second.example/"));
    assert.ok(replies().includes("https://second.example/") && replies().includes("https://github.com/o/r/pull/74/files"));
    const you = forYou(ask());
    assert.deepEqual(you.items.filter((i) => i.title === "PR #74").map((i) => i.note), ["改好了,再看一次"], "one row for a PR, the newest words");
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test("SCRIPT: 👉 lines off a terminal, cut into its width", { skip: process.platform === "win32" }, () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "k-links-test-"));
  try {
    const file = path.join(home, "a-rather-long-folder-name-for-this-test", "SPEC.md");
    fs.mkdirSync(path.dirname(file)); fs.writeFileSync(file, "x");
    const cut = file.indexOf("for-this"), text = ["  👉 PR #74 — 要 merge", "  https://git.example/some-owner/a-rather-long-repository-na", "  me/pull/74", "  done", "",
      "✦ 👉 SPEC — 看第 3 節", "  " + file.slice(0, cut), "  " + file.slice(cut), "  1", "👉 https://short.example/", "  下一段的字"].join("\n");
    fs.writeFileSync(path.join(home, "hc"), `#!/bin/sh\ncat '${home}/out'\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(home, "out"), JSON.stringify({ text }));
    const r = JSON.parse(execFileSync(process.execPath, ["-e", SCRIPT, encodeJob({ terminal: "t1", cols: 62, cwd: home })], { env: { ...process.env, PATH: home + ":" + process.env.PATH }, encoding: "utf8" }));
    assert.equal(r.screen, true);
    assert.deepEqual(r.marks.map((m) => [m.title, m.note, m.at]), [[null, null, "https://short.example/"], ["SPEC", "看第 3 節", file], ["PR #74", "要 merge", "https://git.example/some-owner/a-rather-long-repository-name/pull/74"]]);
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test("same, once, forYou, keepSeen", () => {
  const url = (at, more) => ({ kind: "url", at, time: 1, ...more });
  const pr = same(url("https://github.com/O/r/pull/74"));
  for (const u of ["https://github.com/o/r/pull/74/files?diff=split", "https://github.com/o/r/pull/74#issuecomment-1", "https://www.github.com/o/r/pull/74/"]) assert.equal(same(url(u)), pr, u);
  assert.notEqual(same(url("https://github.com/o/r/pull/7")), pr);
  assert.equal(same(url("https://a.example/x#top")), same(url("https://a.example/x/")));
  assert.notEqual(same(url("https://a.example/#/one")), same(url("https://a.example/#/two")));
  assert.notEqual(same(url("https://a.example/?p=1")), same(url("https://a.example/?p=2")));
  assert.deepEqual(once([url("https://a.example/x#b"), url("https://a.example/x", { title: "X" })]).map((i) => [i.at, i.title]), [["https://a.example/x#b", "X"]]);
  const mark = url("https://a.example/x", { title: "X", note: "look" }), list = { marks: [mark], items: [url("https://b.example/", { reply: 5 })] };
  assert.equal(forYou(list).from, "marks");
  assert.equal(forYou({ marks: [], items: list.items }).items[0].time, 5);
  const done = { [same(mark)]: stamp(mark) };
  assert.deepEqual([forYou(list, done).items.length, forYou(list, done).done.length], [0, 1]);
  assert.equal(forYou({ marks: [{ ...mark, time: 2 }] }, done).items.length, 1, "handed over again");
  const a = keepSeen(null, [mark], 100), b = keepSeen(a, [url("https://new.example/")], 200);
  assert.deepEqual(a.map((m) => m.time), [0]);
  assert.deepEqual(b.map((m) => [m.at, m.time]), [["https://new.example/", 200], ["https://a.example/x", 0]], "one that scrolled away stays");
  assert.deepEqual(describe(mark), { name: "X", where: "look" });
});

test("setup.mjs: writes its block once, keeps what was there, takes it out again", { skip: process.platform === "win32" }, () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "k-links-test-"));
  try {
    const codex = path.join(home, ".codex/AGENTS.md"), setup = new URL("../k-links/tools/k-links/setup.mjs", import.meta.url).pathname;
    fs.mkdirSync(path.dirname(codex)); fs.writeFileSync(codex, "# mine\n\nkeep this\n");
    const go = (...a) => execFileSync(process.execPath, [setup, ...a], { env: { HOME: home, PATH: "/nonexistent" }, encoding: "utf8" });
    go(); const once = fs.readFileSync(codex, "utf8");
    assert.ok(once.startsWith("# mine\n\nkeep this\n\n<!-- k-links:start") && once.includes("👉"));
    assert.equal(go(), ""); assert.equal(fs.readFileSync(codex, "utf8"), once);
    assert.equal(fs.existsSync(path.join(home, ".gemini")), false, "not for agents that aren't here");
    go("--remove"); assert.equal(fs.readFileSync(codex, "utf8"), "# mine\n\nkeep this\n");
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

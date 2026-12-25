// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { SCRIPT, FETCH, encodeJob, pick, describe, ago, opensIn } from "../k-links/mods/k-links/links.js";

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

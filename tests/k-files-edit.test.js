// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { eolOf, withEol, saveText, readOnlyReason, iconColor } from "../vscode-layout/mods/k-files/edit.js";

// A file system that behaves like Herdr's writeTextFile: rejects a stale snapshot.
function disk(files) {
  return {
    files,
    read: async (p) => files[p] ?? null,
    write: async (p, text, expected) => {
      if ((files[p] ?? null) !== expected) throw new Error("stale snapshot");
      files[p] = text;
      return null;
    },
  };
}

test("saveText: writes when the file is as it was read", async () => {
  const fs = disk({ "/a": "old" });
  assert.deepEqual(await saveText("/a", "new", "old", fs), { ok: true });
  assert.equal(fs.files["/a"], "new");
});

test("saveText: someone changed it → conflict, nothing overwritten", async () => {
  const fs = disk({ "/a": "theirs" });
  assert.deepEqual(await saveText("/a", "mine", "old", fs), { conflict: true, disk: "theirs" });
  assert.equal(fs.files["/a"], "theirs");
});

test("saveText: deleted meanwhile → conflict with disk null; expected null creates", async () => {
  const fs = disk({});
  assert.deepEqual(await saveText("/a", "mine", "old", fs), { conflict: true, disk: null });
  assert.deepEqual(await saveText("/a", "mine", null, fs), { ok: true });
  assert.equal(fs.files["/a"], "mine");
});

test("saveText: already the same text counts as saved; other failures are errors", async () => {
  assert.deepEqual(await saveText("/a", "same", "old", disk({ "/a": "same" })), { ok: true });
  const denied = { read: async () => "old", write: async () => { throw new Error("permission denied"); } };
  assert.deepEqual(await saveText("/a", "new", "old", denied), { error: "permission denied" });
  const gone = { read: async () => { throw new Error("io"); }, write: async () => { throw new Error("io"); } };
  assert.deepEqual(await saveText("/a", "new", "old", gone), { error: "io" });
});

test("line endings: a \\r\\n file keeps them", () => {
  assert.equal(eolOf("a\r\nb"), "\r\n");
  assert.equal(eolOf("a\nb"), "\n");
  assert.equal(eolOf(null), "\n");
  assert.equal(withEol("a\nb\n", "\r\n"), "a\r\nb\r\n");
  assert.equal(withEol("a\r\nb\n", "\r\n"), "a\r\nb\r\n");
  assert.equal(withEol("a\nb", "\n"), "a\nb");
});

test("readOnlyReason: other machines and truncated files", () => {
  assert.equal(readOnlyReason({ on: null, truncated: false }), null);
  assert.equal(readOnlyReason({ on: "laptop", truncated: false }), "read-only · on laptop");
  assert.equal(readOnlyReason({ on: null, truncated: true }), "read-only · too large to edit");
});

test("iconColor: by extension, case-insensitive; unknown and dotfiles get none", () => {
  assert.equal(iconColor("main.js"), "ansi3");
  assert.equal(iconColor("README.MD"), "ansi4");
  assert.equal(iconColor("package.json"), "ansi2");
  assert.equal(iconColor("Dockerfile"), "ansi6");
  assert.equal(iconColor("shot.png"), "working");
  assert.equal(iconColor("LICENSE"), null);
  assert.equal(iconColor(".gitignore"), null);
  assert.equal(iconColor("a.unknown"), null);
});

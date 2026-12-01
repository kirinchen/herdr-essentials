// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRemote, pickRemote, branchUrl, pullsUrl, searchPath, Cache, openPulls } from "../vscode-layout/mods/k-status/github.js";

test("parseRemote: GitHub remotes in their usual spellings", () => {
  const r = { owner: "kirin", repo: "herdr-essentials" };
  for (const url of [
    "https://github.com/kirin/herdr-essentials.git",
    "https://github.com/kirin/herdr-essentials",
    "https://github.com/kirin/herdr-essentials/\n",
    "http://www.github.com/kirin/herdr-essentials.git",
    "https://user:token@github.com/kirin/herdr-essentials.git",
    "git@github.com:kirin/herdr-essentials.git",
    "github.com:kirin/herdr-essentials",
    "ssh://git@github.com/kirin/herdr-essentials.git",
    "ssh://git@github.com:22/kirin/herdr-essentials",
    "git://github.com/kirin/herdr-essentials.git",
    "GIT@GitHub.com:kirin/herdr-essentials.GIT",
  ]) assert.deepEqual(parseRemote(url), r, url);
  assert.deepEqual(parseRemote("git@github.com:a-b/c.d_e.git"), { owner: "a-b", repo: "c.d_e" });
});

test("parseRemote: anything else is null", () => {
  for (const url of [
    "", null, undefined, "   ",
    "https://gitlab.com/kirin/x.git",
    "git@gitlab.com:kirin/x.git",
    "https://github.com.evil.test/kirin/x",
    "https://github.com/kirin",
    "https://github.com/kirin/x/tree/main",
    "github-work:kirin/x.git",           // an ssh host alias: can't tell it's GitHub
    "/home/user/repos/x.git",
    "../x",
    "file:///srv/git/x.git",
    "C:\\repos\\x",
    "https://github.com/kirin/..",
    "https://github.com/ki rin/x",
  ]) assert.equal(parseRemote(url), null, String(url));
});

test("pickRemote: origin, else the first", () => {
  assert.equal(pickRemote("upstream\norigin\n"), "origin");
  assert.equal(pickRemote("upstream\r\nfork\r\n"), "upstream");
  assert.equal(pickRemote(""), null);
});

test("URLs: branch page, pulls, PR search", () => {
  const r = { owner: "o", repo: "r" };
  assert.equal(branchUrl(r, "main"), "https://github.com/o/r/tree/main");
  assert.equal(branchUrl(r, "feat/a b#1"), "https://github.com/o/r/tree/feat/a%20b%231");
  assert.equal(pullsUrl(r), "https://github.com/o/r/pulls");
  assert.equal(searchPath(r), "search/issues?q=repo%3Ao%2Fr%20is%3Apr%20is%3Aopen&per_page=1");
});

test("Cache: one load at a time, again after ttl, failures stored as null", async () => {
  let now = 0, calls = 0;
  const c = new Cache(1000, () => now);
  const p = c.ensure("k", async () => { calls++; return 3; });
  assert.ok(p);
  assert.equal(c.ensure("k", async () => { calls++; return 4; }), null); // still pending
  await p;
  assert.equal(c.get("k"), 3);
  now = 999; assert.equal(c.ensure("k", () => 5), null);
  now = 1000; await c.ensure("k", () => { throw new Error("x"); });
  assert.equal(c.get("k"), null);
  assert.equal(calls, 1);
});

test("openPulls: gh, then the anonymous API, else null", async () => {
  const r = { owner: "o", repo: "r" };
  const res = (status, body) => async () => ({ status, text: async () => JSON.stringify(body) });
  const noFetch = async () => { throw new Error("should not fetch"); };
  assert.equal(await openPulls(r, { exec: async () => ({ code: 0, stdout: "7\n" }), fetch: noFetch }), 7);
  const noGh = async () => { throw new Error("cannot start gh: program not found"); };
  assert.equal(await openPulls(r, { exec: noGh, fetch: res(200, { total_count: 2 }) }), 2);
  const loggedOut = async () => ({ code: 4, stdout: "", stderr: "gh auth login" });
  assert.equal(await openPulls(r, { exec: loggedOut, fetch: res(200, { total_count: 0 }) }), 0);
  assert.equal(await openPulls(r, { exec: noGh, fetch: res(404, {}) }), null);
  assert.equal(await openPulls(r, { exec: noGh, fetch: async () => { throw new Error("offline"); } }), null);
});

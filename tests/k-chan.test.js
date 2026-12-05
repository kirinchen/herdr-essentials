// Tests for the k-chan watcher's logic (run: node --test tests/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { ROOT } from "./paths.js";

const L = await import(join(ROOT, "k-chan", "tools", "k-chan", "lib.mjs"));
const t = (address, state, extra = {}) => ({ address, state: "live", status: { app: "claude-code", state }, ...extra });

test("the first read only seeds: what is already done does not pop up", () => {
  const { next, changes } = L.diffStatus(null, [t("t1", "done"), t("t2", "working")]);
  assert.deepEqual(changes, []);
  assert.equal(next.get("t1"), "done");
});

test("working → done is a finish; idle → done is not", () => {
  let { next } = L.diffStatus(null, [t("t1", "working"), t("t2", "idle"), t("t3", "blocked")]);
  const { changes } = L.diffStatus(next, [t("t1", "done"), t("t2", "done"), t("t3", "done")]);
  assert.deepEqual(changes.filter(L.isFinish).map((c) => c.address), ["t1", "t3"]);
});

test("done → idle (you looked) is seen; done → done is no change", () => {
  const { next } = L.diffStatus(null, [t("t1", "done"), t("t2", "done")]);
  const { changes } = L.diffStatus(next, [t("t1", "idle"), t("t2", "done")]);
  assert.deepEqual(changes.map((c) => [c.address, L.isSeen(c)]), [["t1", true]]);
});

test("finished terminals and ones without a status are left out; plain-string status works", () => {
  const { next } = L.diffStatus(null, [
    { address: "t1", state: "finished", status: { state: "done" } },
    { address: "t2", state: "live", status: null },
    { address: "t3", state: "live", status: "working" },
  ]);
  assert.deepEqual([...next.keys()], ["t3"]);
});

test("lines: the character's own, else the defaults, with {name} filled in", () => {
  assert.equal(L.pickLine("done", "my-app", { states: { done: { lines: ["{name} ok"] } } }), "my-app ok");
  assert.match(L.pickLine("done", "my-app", null, () => 0), /^my-app /);
  assert.equal(L.pickVoice("done", null), null);
  assert.equal(L.pickVoice("done", { states: { done: { voice: ["voice/a.ogg"] } } }), "voice/a.ogg");
});

test("labels: name, else the folder, else the address", () => {
  assert.equal(L.labelOf({ address: "t1", name: "api" }), "api");
  assert.equal(L.labelOf({ address: "t1", cwd: "/home/me/proj/site" }), "site");
  assert.equal(L.labelOf({ address: "t1" }), "t1");
});

test("the spec keeps the place the helper wrote back, pops open, never takes the keyboard", () => {
  const first = L.nextSpec(null, { html: "<p>", data: { seq: 1 }, place: { x: 10, y: 20 } });
  assert.deepEqual([first.x, first.y, first.width, first.height, first.topmost, first.frame, first.focus], [10, 20, L.WIN.width, L.WIN.height, true, false, false]);
  const again = L.nextSpec({ ...first, x: 500, y: 600, collapsed: true, minimized: true }, { html: "<p>", data: { seq: 2 }, place: { x: 0, y: 0 } });
  assert.deepEqual([again.x, again.y, again.collapsed, again.minimized, again.data.seq], [500, 600, false, false, 2]);
});

test("the page shows the watcher's data as text, not markup", () => {
  const page = readFileSync(join(ROOT, "k-chan", "tools", "k-chan", "page.html"), "utf8");
  assert.doesNotMatch(page, /\.innerHTML\s*=\s*[^;]*\bd\./, "data from the watcher goes through textContent");
});

test("the window is see-through where the page paints nothing; config can still fade the whole window", () => {
  const d = L.nextSpec(null, { html: "", data: {} });
  assert.equal(d.transparent, true);
  assert.deepEqual([d.opacity, d.behindOpacity, d.hoverOpacity], [1, undefined, 1]);
  const c = L.nextSpec(d, { html: "", data: {}, look: { opacity: 0.6, behindOpacity: 0.35, hoverOpacity: 5 } });
  assert.deepEqual([c.opacity, c.behindOpacity, c.hoverOpacity], [0.6, 0.35, 1]);
  assert.equal(L.nextSpec(c, { html: "", data: {} }).behindOpacity, undefined, "fading behind is off again when not asked");
});

// ---- the character's states (like an animator)
const CH = {
  map: { working: "busy" },
  states: {
    busy: { pose: "think" },
    testing: { describe: "running tests", lines: ["{name} testing"] },
    cheer: { popup: true, anim: { file: "anim/cheer.webp", frames: 8, frameWidth: 64, frameHeight: 80, fps: 10, loop: false } },
    "bad name!": {},
  },
  transitions: [{ from: "*", to: "done", via: "cheer", exitAfter: 2 }, { from: "busy", to: "idle", via: "nope" }],
};

test("states: the four herdr ones and move, plus the character's own; agents may only say defined ones", () => {
  assert.deepEqual(Object.keys(L.statesOf(CH)), ["idle", "working", "blocked", "done", "move", "drag", "busy", "testing", "cheer"]);
  assert.equal(L.statesOf(null).done.popup, true);
  assert.equal(L.checkState(CH, "testing").ok, true);
  assert.equal(L.checkState(CH, "dancing").ok, false);
  assert.equal(L.checkState(CH, "bad name!").ok, false);
});

test("map: herdr status → character state, else the same name", () => {
  assert.equal(L.mapStatus(CH, "working"), "busy");
  assert.equal(L.mapStatus(CH, "done"), "done");
  assert.equal(L.mapStatus({ map: { idle: "ghost" } }, "idle"), "idle");
});

test("an agent's state wins while fresh, and only if the character has it", () => {
  const now = 1_000_000;
  assert.equal(L.effectiveState(CH, "working", { state: "testing", t: now - 1000 }, now), "testing");
  assert.equal(L.effectiveState(CH, "working", { state: "testing", t: now - L.OVERRIDE_MS }, now), "busy");
  assert.equal(L.effectiveState(CH, "working", { state: "dancing", t: now }, now), "busy");
  assert.equal(L.effectiveState(CH, null, null, now), null);
});

test("transitions: any-state match, the via state must exist", () => {
  assert.deepEqual(L.transitionFor(CH, "busy", "done"), { via: "cheer", exitAfter: 2 });
  assert.equal(L.transitionFor(CH, "busy", "idle"), null);
  assert.equal(L.transitionFor(null, "working", "done"), null);
});

test("popping up: popup states do, idle → done and the first sight don't", () => {
  assert.equal(L.popsUp(CH, "busy", "done"), true);
  assert.equal(L.popsUp(CH, "idle", "done"), false);
  assert.equal(L.popsUp(CH, undefined, "done"), false);
  assert.equal(L.popsUp(CH, "busy", "testing"), false);
  assert.equal(L.popsUp(CH, "busy", "cheer"), true);
});

test("own states' lines fall back to their description; animations are checked", () => {
  assert.equal(L.pickLine("testing", "api", CH), "api testing");
  assert.equal(L.pickLine("cheer", "api", CH), "api:cheer");
  assert.deepEqual(L.animOf("cheer", CH), { file: "anim/cheer.webp", loop: false, frames: 8, frameWidth: 64, frameHeight: 80, fps: 10 });
  assert.deepEqual(L.animOf("x", { states: { x: { anim: "a.webp" } } }), { file: "a.webp", loop: true });
  assert.equal(L.animOf("busy", CH), null);
});

test("an update in place keeps the window collapsed", () => {
  const old = { ...L.nextSpec(null, { html: "", data: {} }), collapsed: true };
  assert.equal(L.nextSpec(old, { html: "", data: {}, reopen: false }).collapsed, true);
  assert.equal(L.nextSpec(old, { html: "", data: {} }).collapsed, false);
});

// ---- per Space: off unless turned on; a Space's own settings over the character
test("a terminal belongs to the deepest enabled Space holding its folder, else the one its `where` names", () => {
  const spaces = {
    a: { enabled: true, path: "/p/proj", name: "proj" },
    b: { enabled: true, path: "/p/proj/sub", name: "sub" },
    c: { enabled: false, path: "/p/off", name: "off" },
    d: { enabled: true, name: "named" },
  };
  assert.equal(L.spaceOf({ cwd: "/p/proj/sub/x" }, spaces), "b");
  assert.equal(L.spaceOf({ cwd: "/p/proj" }, spaces), "a");
  assert.equal(L.spaceOf({ cwd: "/p/project" }, spaces), null);
  assert.equal(L.spaceOf({ cwd: "/p/off/x" }, spaces), null);
  assert.equal(L.spaceOf({ cwd: "/q", where: "named / #3" }, spaces), "d");
  assert.equal(L.spaceOf({ cwd: "C:\\Users\\me\\proj\\x" }, { w: { enabled: true, path: "c:/users/me/proj" } }, true), "w");
  assert.equal(L.spaceOf({ cwd: "/p/proj" }, undefined), null);
  assert.equal(L.spaceAt("/p/off/x", spaces), "c");
});

test("a Space's states go over the character's, field by field, with files from the right folder", () => {
  const ch = { states: { done: { lines: ["c"], anim: "a.webp", voice: ["v.ogg"] }, cheer: { popup: true } } };
  const sp = { states: { done: { voice: ["mine.ogg"], lines: null }, testing: { describe: "t", anim: { file: "anim-testing.webp", frames: 6 } } } };
  const look = L.lookFor(ch, "/char", sp, "/space");
  assert.deepEqual(look.states.done.lines, ["c"]);
  assert.deepEqual(look.states.done.voice, ["mine.ogg"]);
  assert.deepEqual(look.states.done._dirs, { anim: "/char", voice: "/space" });
  assert.deepEqual(look.states.testing._dirs, { anim: "/space", voice: "/char" });
  assert.equal(L.checkState(look, "testing").ok, true);
  assert.deepEqual(L.animOf("testing", look), { file: "anim-testing.webp", loop: true, frames: 6, fps: 12 });
  assert.deepEqual(Object.keys(L.lookFor(null, null, null, null).states), []);
});

test("colors from config are checked", () => {
  assert.equal(L.colorOf("#fdf6ff"), "#fdf6ff");
  assert.equal(L.colorOf("#abc"), "#abc");
  assert.equal(L.colorOf("red;background:url(x)"), null);
  assert.equal(L.colorOf(null), null);
});

test("a Space's look: background and character opacity apart; an old whole-window opacity counts as the background's", () => {
  assert.deepEqual(L.lookOfSpace(null), { background: "#fdf6ff", bgOpacity: 0.85, charOpacity: 1, fadeBehind: false });
  assert.deepEqual(L.lookOfSpace({ background: "#000", opacity: 0.4 }), { background: "#000", bgOpacity: 0.4, charOpacity: 1, fadeBehind: false });
  assert.deepEqual(L.lookOfSpace({ bgOpacity: 0, opacity: 0.4, charOpacity: 0, background: "red", fadeBehind: true }), { background: "#fdf6ff", bgOpacity: 0, charOpacity: 0.1, fadeBehind: true });
  assert.equal(L.rgbaOf("#fdf6ff", 0.5), "rgba(253, 246, 255, 0.5)");
  assert.equal(L.rgbaOf("#abc", 2), "rgba(170, 187, 204, 1)");
  assert.equal(L.rgbaOf("url(x)", 1), null);
});

test("one window per Space: names, a free slot left of the open ones, the oldest goes over the limit", () => {
  assert.equal(L.windowName("back/sp1"), "k-chan-w-back_sp1");
  assert.equal(L.windowName(null), "k-chan-w");
  const base = { x: 1000, y: 600 };
  assert.deepEqual(L.stackPlace(base, []), base);
  assert.deepEqual(L.stackPlace(base, [{ x: 1000, y: 600 }]), { x: 728, y: 600 });
  assert.deepEqual(L.stackPlace(base, [{ x: 1000, y: 600 }, { x: 728, y: 600 }]), { x: 456, y: 600 });
  assert.deepEqual(L.stackPlace(base, [{ x: 200, y: 100 }, null]), base, "far-away and unknown windows don't count");
  assert.equal(L.stackPlace(null, []), null);
  const wins = [{ key: "a", at: 1 }, { key: "b", at: 3 }, { key: "c", at: 2 }];
  assert.deepEqual(L.overLimit(wins, 3), ["a"]);
  assert.deepEqual(L.overLimit(wins, 2), ["a", "c"]);
  assert.deepEqual(L.overLimit(wins.slice(0, 1), 3), []);
});

test("notifying: done and blocked by default; the spot is on the home's screen; walks take 0.5–2.5 s", () => {
  assert.equal(L.isNotify(null, "done"), true);
  assert.equal(L.isNotify(null, "blocked"), true);
  assert.equal(L.isNotify(null, "working"), false);
  assert.equal(L.isNotify({ states: { done: { notify: false } } }, "done"), false);
  assert.equal(L.popsUp(null, "working", "blocked"), true, "blocked pops up now too");
  const screens = [{ x: 0, y: 0, width: 1920, height: 1080 }, { x: 1920, y: 0, width: 1280, height: 1024 }];
  assert.deepEqual(L.notifySpot(screens, { x: 1636, y: 676 }), { x: 830, y: 48 });
  assert.deepEqual(L.notifySpot(screens, { x: 2900, y: 600 }), { x: 2430, y: 48 });
  assert.deepEqual(L.notifySpot(screens, { x: 100, y: 100 }, "center"), { x: 830, y: (1080 - L.WIN.height) / 2 });
  assert.equal(L.notifySpot([], { x: 0, y: 0 }), null);
  assert.equal(L.travelMs({ x: 0, y: 0 }, { x: 3, y: 4 }), 0);
  assert.equal(L.travelMs({ x: 0, y: 0 }, { x: 100, y: 0 }), 500);
  assert.equal(L.travelMs({ x: 0, y: 0 }, { x: 1200, y: 0 }), 1200);
  assert.equal(L.travelMs({ x: 0, y: 0 }, { x: 9000, y: 0 }), 2500);
  assert.equal(L.facing({ x: 500 }, { x: 100 }), "left");
  assert.equal(L.facing({ x: 100 }, { x: 500 }), "right");
});

test("tts: the configured command with {text} and {out} filled in, no shell; bad config is refused", () => {
  assert.deepEqual(L.ttsArgs(["say", "-o", "{out}", "{text}"], "my-app 做完囉", "/t/a.mp3"), ["say", "-o", "/t/a.mp3", "my-app 做完囉"]);
  assert.deepEqual(L.ttsArgs(["x", "--text={text}"], "a\nb; rm -rf /", "o"), ["x", "--text=a b; rm -rf /"], "one argument, never a shell line");
  assert.equal(L.ttsArgs("say {text}", "hi", "o"), null);
  assert.equal(L.ttsArgs([], "hi", "o"), null);
  assert.equal(L.ttsArgs(["say", "{text}"], "   ", "o"), null);
});

test("pickSaying: recorded lines go with their voice file; otherwise each on its own", () => {
  const ch = { states: { done: { lines: ["a {name}", "b", "c"], voice: ["a.wav", "b.wav", "c.wav"] } } };
  assert.deepEqual(L.pickSaying("done", "x", ch, () => 0.5), { line: "b", voice: "b.wav" });
  assert.deepEqual(L.pickSaying("done", "x", ch, () => 0), { line: "a x", voice: "a.wav" });
  const chime = { states: { done: { lines: ["a", "b"], voice: ["ding.ogg"] } } };
  assert.equal(L.pickSaying("done", "x", chime, () => 0.9).voice, "ding.ogg");
  assert.equal(L.pickSaying("idle", "x", {}, () => 0).voice, null);
});

test("charId / safeRel: only plain folder names and paths inside the folder", () => {
  assert.equal(L.charId("moni"), "moni");
  for (const bad of ["..", "a/b", "", null, "x".repeat(61)]) assert.equal(L.charId(bad), null);
  assert.equal(L.safeRel("voice/done-1.wav"), "voice/done-1.wav");
  assert.equal(L.safeRel("voice\\done.wav"), "voice/done.wav");
  for (const bad of ["../x", "/etc/passwd", "a//b", "C:/x", "", "a/./b"]) assert.equal(L.safeRel(bad), null);
});

test("slugOf: an agent reply's first sentence, without markdown, short", () => {
  assert.equal(L.slugOf("改好了(`b822c88`),已經請 t1m 裝新版。\n\n## 改了什麼\n- 很多"), "改好了(b822c88),已經請 t1m 裝新版。");
  assert.equal(L.slugOf("## 標題\n- **重點**:測試 104 過!還有別的"), "重點:測試 104 過!");
  assert.equal(L.slugOf("```\ncode\n```\n看 [這份](http://x/y) 文件"), "看 這份 文件");
  assert.equal(L.slugOf("Done. All tests pass."), "Done.");
  assert.equal(L.slugOf("長".repeat(60)).length, 40);
  assert.equal(L.slugOf(""), "");
  assert.equal(L.slugOf(null), "");
});

test("winSize: a full-body character (tall frames) gets the taller window; it grows upward", () => {
  assert.deepEqual(L.winSize({ states: { idle: { anim: { frameWidth: 256, frameHeight: 336 } } } }), L.TALL);
  assert.deepEqual(L.winSize({ states: { idle: { anim: { frameWidth: 256, frameHeight: 256 } } } }), L.WIN);
  assert.deepEqual(L.winSize(null), L.WIN);
  const old = { x: 100, y: 500, width: L.WIN.width, height: L.WIN.height, data: {} };
  const s = L.nextSpec(old, { html: "", data: {}, size: L.TALL });
  assert.equal(s.height, L.TALL.height);
  assert.equal(s.y, 500 - (L.TALL.height - L.WIN.height));
});

test("levels: addXp carries over into the next levels; needFor grows", () => {
  assert.equal(L.needFor(1), 60);
  assert.deepEqual(L.addXp(null, 10), { level: 1, xp: 10, up: 0 });
  assert.deepEqual(L.addXp({ level: 1, xp: 55 }, 10), { level: 2, xp: 5, up: 1 });
  assert.deepEqual(L.addXp({ level: 1, xp: 0 }, 60 + 80 + 3), { level: 3, xp: 3, up: 2 });
  assert.deepEqual(L.addXp({ level: -4, xp: "x" }, 0), { level: 1, xp: 0, up: 0 });
});

test("checkPack: a good pack lists its files; missing, outside, too big and wrong type are errors", () => {
  const sizes = { "anim/idle.webp": 100, "anim/working.svg": 50, "voice/hi.wav": 10, "big.png": 5 << 20 };
  const sizeOf = (rel) => sizes[rel] ?? -1;
  const ok = L.checkPack({ states: { idle: { anim: "anim/idle.webp", voice: ["voice/hi.wav"], lines: ["hi"] },
    working: { anim: { file: "anim/working.svg" } } } }, sizeOf);
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.files.sort(), ["anim/idle.webp", "anim/working.svg", "voice/hi.wav"]);
  assert.ok(ok.warnings.some((w) => w.startsWith("blocked")) && ok.warnings.some((w) => w.startsWith("done")));
  const bad = L.checkPack({ states: { idle: { anim: "../x.webp" }, done: { anim: "nope.webp" }, blocked: { anim: "big.png" },
    working: { anim: "anim/idle.txt" }, "bad name": {}, poke: { voice: "anim/idle.webp" }, pet: { lines: "hi" } } }, sizeOf);
  assert.equal(bad.errors.length, 7);
  assert.deepEqual(bad.files, []);
  assert.deepEqual(L.checkPack({ name: "x" }, sizeOf).errors, ['character.json needs a "states" object']);
});

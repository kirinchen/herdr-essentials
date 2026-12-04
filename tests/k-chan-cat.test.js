// k-chan's built-in cat: make.mjs writes a whole character (SVG states + synthesised sounds).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as L from "../k-chan/tools/k-chan/lib.mjs";

const MAKE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "k-chan", "characters", "cat", "make.mjs");

test("cat: every state has art, every line its own sound, nothing in the SVGs that runs", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "k-chan-cat-"));
  try {
    execFileSync(process.execPath, [MAKE, out]);
    const def = JSON.parse(fs.readFileSync(path.join(out, "character.json"), "utf8"));
    for (const s of ["idle", "working", "blocked", "done", "move", "drag", "pet", "eat", "poke", "hunt"]) {
      const st = def.states[s];
      assert.ok(st, s);
      assert.equal(L.animOf(s, def).file, `anim/${s}.svg`);
      const svg = fs.readFileSync(path.join(out, st.anim), "utf8");
      assert.match(svg, /^<svg /);
      assert.doesNotMatch(svg, /<script|\son\w+=|href=|@import/i, s);
      if (st.lines) {
        assert.equal(st.voice.length, st.lines.length, s);    // line i is said with sound i
        for (const v of st.voice) {
          const wav = fs.readFileSync(path.join(out, v));
          assert.equal(wav.toString("latin1", 0, 4), "RIFF");
          assert.ok(wav.length > 5000 && wav.length < 400000, `${v} ${wav.length}`);
        }
      }
    }
    for (const s of ["done", "blocked", "drag", "pet", "eat", "poke", "hunt"]) assert.ok(def.states[s].lines?.length >= 2, s);
    assert.ok(L.checkState(def, "pet").ok);
    assert.equal(def.sounds, true);                          // meows, not words: any line can be said with them
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

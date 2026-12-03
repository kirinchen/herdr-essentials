// k-lens: the pieces that don't need a screen.
import test from "node:test";
import assert from "node:assert/strict";
import { desktop } from "../k-lens/tools/k-lens/lens.mjs";

test("desktop: the box every screen makes together; unknown without screens", () => {
  assert.deepEqual(desktop([{ x: 0, y: 0, width: 1920, height: 1080 }]), { x: 0, y: 0, width: 1920, height: 1080 });
  assert.deepEqual(desktop([{ x: 0, y: 0, width: 1920, height: 1080 }, { x: -1280, y: 200, width: 1280, height: 1024 }]),
    { x: -1280, y: 0, width: 3200, height: 1224 });
  assert.equal(desktop(null), null);
  assert.equal(desktop([{ x: 0 }]), null);
});

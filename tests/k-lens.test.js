// k-lens: the pieces that don't need a screen.
import test from "node:test";
import assert from "node:assert/strict";
import { desktop, liveScreens, cutBox } from "../k-lens/tools/k-lens/lens.mjs";

test("desktop: the box every screen makes together; unknown without screens", () => {
  assert.deepEqual(desktop([{ x: 0, y: 0, width: 1920, height: 1080 }]), { x: 0, y: 0, width: 1920, height: 1080 });
  assert.deepEqual(desktop([{ x: 0, y: 0, width: 1920, height: 1080 }, { x: -1280, y: 200, width: 1280, height: 1024 }]),
    { x: -1280, y: 0, width: 3200, height: 1224 });
  assert.equal(desktop(null), null);
  assert.equal(desktop([{ x: 0 }]), null);
});

test("liveScreens / cutBox: one window per screen in device pixels; a box back on the real screen", () => {
  // the laptop's three: 100 %, 125 % below it, and a portrait one to the right
  const screens = [
    { x: 0, y: 0, width: 1920, height: 1080, px: 0, py: 0, pw: 1920, ph: 1080, scale: 1 },
    { x: -5.6, y: 864, width: 1536, height: 864, px: -7, py: 1080, pw: 1920, ph: 1080, scale: 1.25 },
    { x: 1920, y: -219, width: 1080, height: 1920, px: 1920, py: -219, pw: 1080, ph: 1920, scale: 1 },
  ];
  assert.equal(liveScreens(screens).length, 3);
  assert.equal(liveScreens([{ x: 0, y: 0, width: 10, height: 10 }]), null, "an older k-float: no device pixels");
  assert.deepEqual(cutBox(screens[1], { x: 100, y: 40, w: 200, h: 80 }, 1.25), { x: -7 + 125, y: 1080 + 50, w: 250, h: 100 });
  assert.deepEqual(cutBox(screens[2], { x: 1000, y: 1900, w: 500, h: 500 }, 1), { x: 2920, y: -219 + 1900, w: 80, h: 20 }, "kept on the screen");
});

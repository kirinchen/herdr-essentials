#!/usr/bin/env node
// A cat for k-chan, made entirely by code: every state is an SVG animated with CSS, every sound a
// waveform synthesised here (meows of different lengths, trills, a scared yowl, a hiss, purring).
// No packages, no recordings, no generated images.
//
//   node make.mjs [OUT_DIR]     (default: <App home>/data/k-chan/characters/cat)
//
// The eyes and head follow the mouse: the page sets --gx / --gy (-1…1) on the character, and the
// SVG's .c-look / .c-eyes groups move by them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const home = process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app");
const OUT = path.resolve(process.argv[2] || path.join(home, "data", "k-chan", "characters", "cat"));

// ---------------------------------------------------------------- drawing
const C = { fur: "#f6a65a", dark: "#d9823a", belly: "#fff4e6", line: "#4a2f1e", pink: "#ff9fb1", eye: "#2b1d14", mouth: "#c4455a" };
const mirrorX = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${240 - +x} ${y}`);

const ear = (d, inner) => `<path d="${d}" fill="${C.fur}" stroke="${C.line}" stroke-width="3" stroke-linejoin="round"/><path d="${inner}" fill="${C.pink}"/>`;
const EAR_L = ["M70 82 L70 28 L110 58 Z", "M78 72 L78 42 L101 60 Z"];
const ears = (pose) => {
  const tilt = pose === "flat" ? 28 : pose === "relaxed" ? 10 : 0;
  return `<g style="transform-origin:90px 70px;transform:rotate(${-tilt}deg)"><g class="c-ear-l">${ear(...EAR_L)}</g></g>
  <g style="transform-origin:150px 70px;transform:rotate(${tilt}deg)"><g class="c-ear-r">${ear(mirrorX(EAR_L[0]), mirrorX(EAR_L[1]))}</g></g>`;
};

function eyes(kind) {
  const pair = (one) => [one(98), one(142)].join("");
  const open = pair((x) => `<ellipse cx="${x}" cy="98" rx="9" ry="11.5" fill="${C.eye}"/><circle cx="${x + 3}" cy="93" r="3.4" fill="#fff"/><circle cx="${x - 3}" cy="103" r="1.6" fill="#fff"/>`);
  const arc = (x, y1, y2, w = 4.5) => `<path d="M${x - 10} ${y1} Q${x} ${y2} ${x + 10} ${y1}" fill="none" stroke="${C.eye}" stroke-width="${w}" stroke-linecap="round"/>`;
  switch (kind) {
    case "happy": return pair((x) => arc(x, 101, 87));
    case "closed": return pair((x) => arc(x, 96, 106, 4));
    case "squeeze": return `<path d="M88 89 L106 98 L88 107" fill="none" stroke="${C.eye}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M152 89 L134 98 L152 107" fill="none" stroke="${C.eye}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    case "worried": return `<g class="c-blink">${open}</g>
      <path d="M86 81 L106 75" stroke="${C.line}" stroke-width="3.5" stroke-linecap="round"/><path d="M154 81 L134 75" stroke="${C.line}" stroke-width="3.5" stroke-linecap="round"/>`;
    case "big": return pair((x) => `<ellipse cx="${x}" cy="98" rx="11.5" ry="13.5" fill="${C.eye}"/><circle cx="${x + 4}" cy="92" r="4.6" fill="#fff"/><circle cx="${x - 4}" cy="104" r="2.2" fill="#fff"/>`);
    case "wide": return pair((x) => `<circle cx="${x}" cy="97" r="12" fill="#fff" stroke="${C.eye}" stroke-width="3"/><circle cx="${x}" cy="97" r="4.5" fill="${C.eye}"/>`);
    case "down": return `<g transform="translate(0 4)"><g class="c-blink">${open}</g></g>`;
    default: return `<g class="c-blink">${open}</g>`;
  }
}
function mouth(kind) {
  switch (kind) {
    case "open": return `<path d="M110 113 Q120 130 130 113 Z" fill="${C.mouth}" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case "wavy": return `<path d="M106 119 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 6 0" fill="none" stroke="${C.line}" stroke-width="2.5" stroke-linecap="round"/>`;
    case "small": return `<ellipse cx="120" cy="118" rx="3.5" ry="4" fill="${C.mouth}" stroke="${C.line}" stroke-width="2"/>`;
    default: return `<path d="M120 113 q-5 8 -11 2 M120 113 q5 8 11 2" fill="none" stroke="${C.line}" stroke-width="2.5" stroke-linecap="round"/>`;
  }
}
const whiskers = `<g stroke="${C.line}" stroke-width="2" stroke-linecap="round" opacity=".7">
  <path d="M72 108 L40 101"/><path d="M72 115 L38 117"/><path d="M168 108 L200 101"/><path d="M168 115 L202 117"/></g>`;

function head({ eye = "open", mouthKind = "w", earPose = "up", blush = 0.55 } = {}) {
  return `<g class="c-look"><g class="c-tilt">
  ${ears(earPose)}
  <ellipse cx="120" cy="96" rx="60" ry="50" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>
  <g stroke="${C.dark}" stroke-width="4.5" stroke-linecap="round"><path d="M111 51 l3 11"/><path d="M120 49 v13"/><path d="M129 51 l-3 11"/></g>
  <ellipse cx="120" cy="116" rx="22" ry="15" fill="${C.belly}"/>
  <ellipse cx="82" cy="114" rx="10" ry="6" fill="${C.pink}" opacity="${blush}"/><ellipse cx="158" cy="114" rx="10" ry="6" fill="${C.pink}" opacity="${blush}"/>
  <g class="c-eyes">${eyes(eye)}</g>
  <path d="M114.5 107 h11 l-5.5 6 Z" fill="${C.pink}" stroke="${C.line}" stroke-width="1.8" stroke-linejoin="round"/>
  ${mouth(mouthKind)}${whiskers}
  </g></g>`;
}
const tail = (d, cls = "c-tail") => `<g class="${cls}"><path d="${d}" fill="none" stroke="${C.line}" stroke-width="17" stroke-linecap="round"/>
  <path d="${d}" fill="none" stroke="${C.fur}" stroke-width="11" stroke-linecap="round"/></g>`;
const TAIL = { up: "M162 176 C 205 178, 214 140, 198 112", low: "M162 182 C 196 196, 214 190, 222 174", high: "M160 168 C 196 150, 198 108, 182 84", hang: "M120 168 C 128 190, 112 200, 124 212" };
const body = (extra = "") => `<ellipse cx="120" cy="154" rx="50" ry="42" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>
  <ellipse cx="120" cy="162" rx="29" ry="28" fill="${C.belly}"/>
  <ellipse cx="80" cy="181" rx="20" ry="13" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>
  <ellipse cx="160" cy="181" rx="20" ry="13" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>${extra}`;
const paw = (x, y, cls = "") => `<g class="${cls}"><ellipse cx="${x}" cy="${y}" rx="13" ry="9" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/>
  <path d="M${x - 4} ${y - 3} v5 M${x + 4} ${y - 3} v5" stroke="${C.line}" stroke-width="1.6" stroke-linecap="round"/></g>`;
const sparkle = (x, y, s, delay) => `<path class="c-spark" style="animation-delay:${delay}s;transform-origin:${x}px ${y}px" d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z" fill="#ffd54a"/>`;
const sweat = (x, y, delay = 0, speed = 1.8) => `<path class="c-sweat" style="animation:c-drip ${speed}s ease-in infinite ${delay}s" d="M${x} ${y} q6 9 0 13 q-6 -4 0 -13 Z" fill="#8fd3ff" stroke="#3d8fc4" stroke-width="1.5"/>`;

// Shared motion: gaze (from the page), blinking, breathing, the tail. Each state adds its own.
const BASE = `
.c-look{transform:translate(calc(var(--gx,0)*5px),calc(var(--gy,0)*3px));transition:transform .18s ease-out}
.c-eyes{transform:translate(calc(var(--gx,0)*4px),calc(var(--gy,0)*3.5px));transition:transform .15s ease-out}
.c-blink{transform-origin:120px 98px;animation:c-blink 4.2s infinite}
@keyframes c-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
.c-breathe{transform-origin:120px 196px;animation:c-breathe 3s ease-in-out infinite}
@keyframes c-breathe{50%{transform:scale(1.015,1.03)}}
.c-tail{transform-origin:162px 178px;animation:c-sway 2.6s ease-in-out infinite}
@keyframes c-sway{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(10deg)}}
.c-spark{animation:c-twinkle 1.4s ease-in-out infinite}
@keyframes c-twinkle{0%,100%{transform:scale(.2);opacity:0}50%{transform:scale(1);opacity:1}}
@keyframes c-drip{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(14px);opacity:0}}
`;
const svg = (css, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 216" width="240" height="216">
<style>${BASE}${css}</style>
${inner}
</svg>
`;

const STATES = {
  idle: svg(`
.c-ear-r{transform-origin:150px 70px;animation:c-twitch 7s infinite}
@keyframes c-twitch{0%,80%,86%,100%{transform:rotate(0)}83%{transform:rotate(14deg)}}`,
    `${tail(TAIL.up)}<g class="c-breathe">${body(paw(104, 194) + paw(136, 194))}${head()}</g>`),

  working: svg(`
.c-tail{animation-duration:1.2s}
.c-tap-l{animation:c-tap .32s ease-in-out infinite}
.c-tap-r{animation:c-tap .32s ease-in-out infinite .16s}
@keyframes c-tap{50%{transform:translateY(-7px)}}
.c-code{animation:c-float 2.4s linear infinite;opacity:0}
@keyframes c-float{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(-46px);opacity:0}}`,
    `${tail(TAIL.up)}<g class="c-breathe">${body()}${head({ eye: "down" })}</g>
  <rect x="80" y="150" width="80" height="44" rx="5" fill="#d7dee8" stroke="${C.line}" stroke-width="3"/>
  <circle cx="120" cy="171" r="5" fill="#fff" opacity=".8"/>
  <rect x="70" y="190" width="100" height="10" rx="3" fill="#aab4c2" stroke="${C.line}" stroke-width="3"/>
  ${paw(100, 188, "c-tap-l")}${paw(140, 188, "c-tap-r")}
  <g font-family="monospace" font-weight="bold" font-size="15" fill="#6b8cff">
    <text class="c-code" x="30" y="150">&lt;/&gt;</text>
    <text class="c-code" x="186" y="140" style="animation-delay:.8s">{ }</text>
    <text class="c-code" x="44" y="118" style="animation-delay:1.6s">;</text></g>`),

  blocked: svg(`
.c-tilt{transform-origin:120px 140px;animation:c-tilt 2.4s ease-in-out infinite}
@keyframes c-tilt{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(7deg)}}
.c-tail{animation-duration:3.4s}
.c-q{animation:c-bob 1.2s ease-in-out infinite}
@keyframes c-bob{50%{transform:translateY(-6px)}}`,
    `${tail(TAIL.low)}<g class="c-breathe">${body(paw(104, 194) + paw(136, 194))}${head({ eye: "worried", mouthKind: "small", earPose: "flat" })}</g>
  <text class="c-q" x="186" y="44" font-family="sans-serif" font-weight="900" font-size="38" fill="#7c5cff" stroke="#fff" stroke-width="2">?</text>
  ${sweat(180, 60)}`),

  done: svg(`
.c-hop{transform-origin:120px 210px;animation:c-hop .7s ease-in-out infinite}
@keyframes c-hop{0%,100%{transform:translateY(0) scale(1.03,.97)}45%{transform:translateY(-12px) scale(.98,1.03)}}
.c-wave{transform-origin:150px 150px;animation:c-wave .45s ease-in-out infinite alternate}
@keyframes c-wave{from{transform:rotate(-14deg)}to{transform:rotate(16deg)}}
.c-tail{animation-duration:.5s}`,
    `${sparkle(36, 52, 9, 0)}${sparkle(206, 34, 11, 0.5)}${sparkle(214, 120, 7, 0.9)}${sparkle(30, 130, 6, 0.3)}
  <g class="c-hop">${tail(TAIL.high)}${body(paw(104, 194))}
  <g class="c-wave"><path d="M150 150 L200 108" stroke="${C.line}" stroke-width="17" stroke-linecap="round"/><path d="M150 150 L200 108" stroke="${C.fur}" stroke-width="11" stroke-linecap="round"/>${paw(203, 103)}</g>
  ${head({ eye: "happy", mouthKind: "open", blush: 0.8 })}</g>`),

  move: svg(`
.c-hop{transform-origin:120px 210px;animation:c-hop .42s ease-in-out infinite}
@keyframes c-hop{0%,100%{transform:translateY(0) rotate(4deg) scale(1.03,.97)}50%{transform:translateY(-14px) rotate(6deg) scale(.98,1.03)}}
.c-step-l{animation:c-step .42s ease-in-out infinite}
.c-step-r{animation:c-step .42s ease-in-out infinite .21s}
@keyframes c-step{50%{transform:translateY(-6px)}}
.c-dust{animation:c-puff .84s ease-out infinite;opacity:0}
@keyframes c-puff{0%{transform:translate(0,0) scale(.4);opacity:.8}100%{transform:translate(-26px,-6px) scale(1.4);opacity:0}}
.c-tail{animation-duration:.42s}`,
    `<circle class="c-dust" cx="70" cy="200" r="8" fill="#e8dccb"/><circle class="c-dust" cx="60" cy="204" r="6" fill="#e8dccb" style="animation-delay:.42s"/>
  <g class="c-hop">${tail(TAIL.up)}${body(paw(104, 194, "c-step-l") + paw(136, 194, "c-step-r"))}${head({ eye: "happy" })}</g>`),

  drag: svg(`
.c-shake{animation:c-shake .09s linear infinite}
@keyframes c-shake{0%,100%{transform:translateX(-1.6px)}50%{transform:translateX(1.6px)}}
.c-legs{transform-origin:120px 170px;animation:c-kick .3s ease-in-out infinite alternate}
@keyframes c-kick{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
.c-hang{transform-origin:120px 168px;animation:c-swing .5s ease-in-out infinite alternate}
@keyframes c-swing{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
.c-bang{animation:c-bob .3s ease-in-out infinite alternate}
@keyframes c-bob{to{transform:translateY(-4px)}}`,
    `<g class="c-shake">${tail(TAIL.hang, "c-hang")}
  <g class="c-legs" stroke-linecap="round">
    ${[[92, 172, 86, 206], [148, 172, 154, 206], [106, 176, 104, 210], [134, 176, 136, 210]].map(([x1, y1, x2, y2]) =>
      `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${C.line}" stroke-width="17"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${C.fur}" stroke-width="11"/>`).join("")}</g>
  <ellipse cx="120" cy="150" rx="44" ry="46" fill="${C.fur}" stroke="${C.line}" stroke-width="3"/><ellipse cx="120" cy="158" rx="26" ry="30" fill="${C.belly}"/>
  ${head({ eye: "squeeze", mouthKind: "wavy", earPose: "flat", blush: 0.85 })}</g>
  ${sweat(184, 66, 0, 0.9)}${sweat(54, 72, 0.45, 0.9)}
  <text class="c-bang" x="190" y="40" font-family="sans-serif" font-weight="900" font-size="30" fill="#ff5a5a" stroke="#fff" stroke-width="2">!!</text>`),

  eat: svg(`
.c-chomp{transform-origin:120px 140px;animation:c-chomp .26s ease-in-out infinite}
@keyframes c-chomp{50%{transform:translateY(3px) rotate(-2deg)}}
.c-fish{transform-origin:150px 124px;animation:c-nibble .26s ease-in-out infinite}
@keyframes c-nibble{50%{transform:rotate(8deg) translateX(-2px)}}
.c-nom{animation:c-float 1.3s ease-out infinite;opacity:0}
@keyframes c-float{0%{transform:translateY(0);opacity:0}25%{opacity:1}100%{transform:translateY(-30px);opacity:0}}`,
    `${tail(TAIL.up)}<g class="c-breathe">${body(paw(104, 194) + paw(136, 194))}<g class="c-chomp">${head({ eye: "happy", mouthKind: "open", blush: 0.9 })}</g></g>
  <g class="c-fish"><path d="M128 124 Q146 110 166 122 Q146 134 128 124 Z" fill="#8fb8de" stroke="${C.line}" stroke-width="2.5"/>
    <path d="M166 122 L180 112 L178 132 Z" fill="#8fb8de" stroke="${C.line}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="136" cy="122" r="2" fill="${C.line}"/></g>
  <text class="c-nom" x="186" y="76" font-family="sans-serif" font-weight="900" font-size="18" fill="#ff8a3d">嚼</text>
  <text class="c-nom" x="34" y="86" font-family="sans-serif" font-weight="900" font-size="15" fill="#ff8a3d" style="animation-delay:.65s">嚼</text>`),

  poke: svg(`
.c-jump{transform-origin:120px 210px;animation:c-jump .7s cubic-bezier(.3,1.5,.5,1) 1 both}
@keyframes c-jump{0%{transform:translateY(0) scale(1)}25%{transform:translateY(-22px) scale(.96,1.06)}60%{transform:translateY(0) scale(1.05,.95)}100%{transform:none}}
.c-tail{animation-duration:.25s}
.c-bang{animation:c-bob .3s ease-in-out infinite alternate}
@keyframes c-bob{to{transform:translateY(-4px)}}`,
    `<g class="c-jump">${tail(TAIL.high)}${body(paw(104, 194) + paw(136, 194))}${head({ eye: "wide", mouthKind: "small" })}</g>
  <text class="c-bang" x="196" y="46" font-family="sans-serif" font-weight="900" font-size="34" fill="#ff5a5a" stroke="#fff" stroke-width="2">!</text>`),

  hunt: svg(`
.c-crouch{transform-origin:120px 210px;transform:scale(1.06,.86)}
.c-wiggle{transform-origin:120px 200px;animation:c-wiggle .22s ease-in-out infinite alternate}
@keyframes c-wiggle{from{transform:translateX(-3px) rotate(-1deg)}to{transform:translateX(3px) rotate(1deg)}}
.c-tail{transform-origin:162px 182px;animation:c-flick .4s ease-in-out infinite}
@keyframes c-flick{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(9deg)}}`,
    `<g class="c-crouch"><g class="c-wiggle">${tail(TAIL.low)}${body(paw(98, 196) + paw(142, 196))}</g></g>
  <g transform="translate(0 16)">${head({ eye: "big", mouthKind: "small", earPose: "up", blush: 0.4 })}</g>`),

  pet: svg(`
.c-purr{animation:c-purr .07s linear infinite}
@keyframes c-purr{0%,100%{transform:translateY(0)}50%{transform:translateY(.7px)}}
.c-lean{transform-origin:120px 200px;animation:c-lean 2.6s ease-in-out infinite}
@keyframes c-lean{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
.c-heart{animation:c-rise 2s ease-out infinite;opacity:0}
@keyframes c-rise{0%{transform:translateY(0) scale(.6);opacity:0}25%{opacity:1}100%{transform:translateY(-40px) scale(1.1);opacity:0}}
.c-tail{animation-duration:3.6s}`,
    `<g class="c-lean"><g class="c-purr">${tail(TAIL.up)}${body(paw(104, 194) + paw(136, 194))}${head({ eye: "closed", earPose: "relaxed", blush: 0.95 })}</g></g>
  ${[[188, 70, 0], [40, 84, 0.7], [200, 120, 1.3]].map(([x, y, d]) =>
    `<path class="c-heart" style="animation-delay:${d}s" d="M${x} ${y + 6} C${x - 12} ${y - 2}, ${x - 6} ${y - 12}, ${x} ${y - 5} C${x + 6} ${y - 12}, ${x + 12} ${y - 2}, ${x} ${y + 6} Z" fill="#ff7a9a"/>`).join("")}`),
};

// ---------------------------------------------------------------- sound
const SR = 24000;
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const lerpPts = (pts, t) => {                               // pts: [[t0, v0], …] over 0…1, smooth between
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) {
    const [a, va] = pts[i - 1], [b, vb] = pts[i];
    const u = (t - a) / (b - a || 1), s = u * u * (3 - 2 * u);
    return va + (vb - va) * s;
  }
  return pts[pts.length - 1][1];
};
// A state-variable filter whose centre frequency may change every sample.
function svf() {
  let low = 0, band = 0;
  return (x, fc, q) => { const f = 2 * Math.sin(Math.PI * Math.min(fc, SR / 6.5) / SR); low += f * band; const high = x - low - q * band; band += f * high; return { low, band }; };
}

/** One meow: a harmonic voice with a pitch contour, sung through moving vowel formants (mi-a-ow). */
function meow({ dur = 0.6, f0 = [[0, 560], [0.3, 780], [1, 520]], vowel = [[0, 0], [0.35, 1], [1, 2]], vib = 6, breath = 0.08, harsh = 0, trill = 0, gain = 1 }) {
  const n = Math.floor(dur * SR), out = new Float32Array(n);
  const VOW = [[950, 2700, 3700], [1350, 2100, 3400], [850, 1350, 3100]];   // i, a, u for a small throat
  const fA = svf(), fB = svf(), fC = svf();
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, sec = i / SR;
    const f = lerpPts(f0, t) * (1 + 0.012 * Math.sin(2 * Math.PI * vib * sec)) * (1 + harsh * 0.03 * rnd());
    ph += f / SR;
    let src = 0;
    for (let k = 1; k * f < 4200; k++) src += Math.sin(2 * Math.PI * k * ph) / k;
    if (harsh) src += harsh * 0.6 * Math.sin(Math.PI * ph);              // a growly undertone
    src += breath * rnd() * 3;
    const v = lerpPts(vowel, t), lo = Math.floor(Math.min(v, 1.999)), u = v - lo;
    const F = [0, 1, 2].map((j) => VOW[lo][j] + (VOW[lo + 1][j] - VOW[lo][j]) * u);
    const y = fA(src, F[0], 0.22).band * 0.9 + fB(src, F[1], 0.18).band * 0.55 + fC(src, F[2], 0.25).band * 0.18;
    const env = Math.min(1, sec / 0.035) * Math.min(1, (dur - sec) / 0.14) * (0.75 + 0.25 * Math.sin(Math.PI * t));
    const am = trill ? 0.55 + 0.45 * Math.sin(2 * Math.PI * trill * sec) : 1;
    out[i] = y * env * am * gain;
  }
  return out;
}
/** Purring: a low pulse train, ~25 a second, breathing out (louder, slower) and in (softer, quicker). */
function purr(dur = 3) {
  const n = Math.floor(dur * SR), out = new Float32Array(n), lp = svf(), bp = svf();
  let next = 0, pulse = -1;
  for (let i = 0; i < n; i++) {
    const sec = i / SR, cycle = sec % 2.2, exhale = cycle < 1.3;
    const rate = exhale ? 23 : 27, amp = exhale ? 1 : 0.55;
    if (i >= next) { pulse = i; next = i + Math.floor(SR / (rate * (1 + 0.05 * rnd()))); }
    const age = (i - pulse) / SR;
    const src = (rnd() * 0.8 + Math.sin(2 * Math.PI * 140 * age)) * Math.exp(-age * 90) * amp;
    const y = lp(src, 380, 0.7).low * 0.8 + bp(src, 180, 0.3).band * 0.5;
    const breath = Math.min(1, Math.abs(cycle - 1.3) / 0.08, cycle / 0.08, (2.2 - cycle) / 0.08);   // a pause between
    out[i] = y * Math.min(1, sec / 0.2) * Math.min(1, (dur - sec) / 0.3) * breath;
  }
  return out;
}
// A bite: a short burst of filtered noise.
function crunch() {
  const n = Math.floor(0.07 * SR), out = new Float32Array(n), f = svf();
  for (let i = 0; i < n; i++) { const sec = i / SR; out[i] = f(rnd(), 1800, 0.9).band * Math.exp(-sec * 55); }
  return out;
}
function hiss(dur = 0.7) {
  const n = Math.floor(dur * SR), out = new Float32Array(n), f = svf();
  for (let i = 0; i < n; i++) { const sec = i / SR, x = rnd(); out[i] = (x - f(x, 3800, 0.6).low) * 0.35 * Math.min(1, sec / 0.05) * Math.min(1, (dur - sec) / 0.25); }
  return out;
}
const gap = (s) => new Float32Array(Math.floor(s * SR));
const join = (...parts) => { const out = new Float32Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const mix = (a, b, at = 0, gb = 1) => { const o = Math.floor(at * SR), out = new Float32Array(Math.max(a.length, o + b.length)); out.set(a); for (let i = 0; i < b.length; i++) out[o + i] += b[i] * gb; return out; };
function wav(samples) {
  let peak = 0; for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const k = peak ? 0.85 / peak : 1, buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * k)) * 32767), 44 + i * 2));
  return buf;
}

const S = {
  mew: () => meow({ dur: 0.26, f0: [[0, 820], [0.4, 980], [1, 760]], vowel: [[0, 0], [0.5, 1], [1, 1.4]], gain: 0.8 }),
  meow: () => meow({}),
  meowLong: () => meow({ dur: 1.15, f0: [[0, 480], [0.25, 640], [0.7, 560], [1, 400]], vowel: [[0, 0], [0.3, 1], [0.75, 1.3], [1, 2]], vib: 5 }),
  meowAsk: () => meow({ dur: 0.55, f0: [[0, 520], [0.6, 600], [1, 860]], vowel: [[0, 0], [0.5, 1], [1, 0.6]] }),
  trill: () => meow({ dur: 0.42, f0: [[0, 520], [1, 760]], vowel: [[0, 1.6], [1, 1]], trill: 28, breath: 0.04 }),
  chirp: () => meow({ dur: 0.12, f0: [[0, 900], [1, 1250]], vowel: [[0, 0], [1, 1]], gain: 0.7 }),
  // chattering at prey: very short chirps, fast
  chatter: () => join(...Array.from({ length: 9 }, (_, i) => [meow({ dur: 0.055, f0: [[0, 950 + (i % 2) * 120], [1, 1150]], vowel: [[0, 0.3], [1, 1]], gain: 0.7 }), gap(0.035)]).flat()),
  munch: () => join(...Array.from({ length: 6 }, (_, i) => [crunch(), gap(0.11 + (i % 2) * 0.04)]).flat()),
  yowl: () => meow({ dur: 0.85, f0: [[0, 700], [0.2, 1050], [0.6, 980], [1, 640]], vowel: [[0, 0.2], [0.3, 1], [1, 2]], vib: 11, harsh: 0.9, breath: 0.15 }),
};
const SOUNDS = {                                             // each sound on its own too, for the video
  "meow-short": S.mew(), meow: S.meow(), "meow-long": S.meowLong(), "meow-ask": S.meowAsk(),
  trill: S.trill(), chirp: S.chirp(), yowl: S.yowl(), chatter: S.chatter(), munch: S.munch(), hiss: hiss(), "purr-short": purr(2.4), "purr-long": purr(5),
};
// [line, sound] per state; line i is said with sound i.
const SAY = {
  idle: [["喵?", S.mew()], ["呼嚕嚕…", purr(2.4)]],
  working: [["咪…認真敲鍵盤中", S.trill()], ["喵喵(專心)", join(S.chirp(), gap(0.08), S.chirp())]],
  blocked: [["喵嗚——卡住了，來幫我", S.meowLong()], ["喵?(歪頭)要你決定", S.meowAsk()], ["喵!喵!過來一下", join(S.meow(), gap(0.18), S.meow())]],
  done: [["喵~做完了!", S.meow()], ["喵喵喵!快來看", join(S.mew(), gap(0.1), S.mew(), gap(0.1), S.meow())], ["咪嗚~換你驗收", join(S.trill(), gap(0.05), S.meow())]],
  drag: [["喵嗚!放我下來!", S.yowl()], ["嘶——不要拎我!", join(hiss(), gap(0.05), S.mew())], ["喵哈哈好癢!", join(S.chirp(), gap(0.05), S.chirp(), gap(0.05), S.trill(), gap(0.05), S.chirp())]],
  eat: [["嚼嚼…好吃!", join(S.munch(), gap(0.1), S.trill())], ["喵~還要!", join(S.munch(), gap(0.1), S.meow())]],
  poke: [["喵!?", S.chirp()], ["幹嘛戳我~", S.meowAsk()], ["嗯?叫我嗎", S.trill()]],
  hunt: [["…(盯)", S.chatter()], ["喀喀喀喀!有獵物!", join(S.chatter(), gap(0.15), S.chatter())]],
  pet: [["呼嚕呼嚕…", purr(4)], ["咪~再摸一下", mix(purr(3.2), S.trill(), 2.2, 0.6)]],
};

// ---------------------------------------------------------------- write the character
const DESCRIBE = { idle: "坐著，尾巴慢慢甩、會眨眼", working: "在小筆電上敲鍵盤", blocked: "歪頭、耳朵往後、頭上一個問號",
  done: "跳一跳、揮手、瞇眼笑", move: "蹦蹦跳跳走過去", drag: "被拎起來：腳亂踢、冒汗、尾巴晃",
  eat: "🐟 餵食：叼著魚嚼嚼", poke: "被點一下：嚇一跳跳起來", hunt: "🔍 框選時：趴低盯著、屁股扭、喀喀叫", pet: "滑鼠停在貓身上:瞇眼呼嚕、冒愛心" };
for (const d of ["anim", "voice", "sounds"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const states = {};
for (const [name, art] of Object.entries(STATES)) {
  fs.writeFileSync(path.join(OUT, "anim", `${name}.svg`), art);
  const st = { describe: DESCRIBE[name], anim: `anim/${name}.svg` };
  const say = SAY[name];
  if (say) {
    st.lines = say.map(([l]) => l);
    st.voice = say.map((_, i) => `voice/${name}-${i + 1}.wav`);
    say.forEach(([, s], i) => fs.writeFileSync(path.join(OUT, st.voice[i]), wav(s)));
  }
  states[name] = st;
}
for (const [k, s] of Object.entries(SOUNDS)) fs.writeFileSync(path.join(OUT, "sounds", `${k}.wav`), wav(s));
fs.writeFileSync(path.join(OUT, "character.json"), JSON.stringify({ name: "Neko", madeBy: "make.mjs (all code)", sounds: true, levels: true, states }, null, 2) + "\n");
console.log(OUT);

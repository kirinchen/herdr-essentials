// k-chan: the parts of the watcher that don't touch the outside world (tested in tests/k-chan.test.js).

/** A terminal's agent status as a plain word, or null when its program reports none. */
export function statusOf(t) {
  const s = t?.status;
  if (!s) return null;
  return typeof s === "string" ? s : s.state ?? null;
}

/**
 * Compares the last statuses with a fresh `hc ls --json` list.
 * Returns { next, changes }: next maps address → status for the live terminals that report one;
 * changes lists { address, from, to, terminal } for those whose status changed since `prev`.
 * The first call (prev = null) only seeds: nothing that was already done pops up at start.
 */
export function diffStatus(prev, list) {
  const next = new Map();
  const changes = [];
  for (const t of list || []) {
    if (t.state && t.state !== "live") continue;
    const to = statusOf(t);
    if (!to) continue;
    next.set(t.address, to);
    if (!prev) continue;
    const from = prev.get(t.address) ?? null;
    if (from !== to) changes.push({ address: t.address, from, to, terminal: t });
  }
  return { next, changes };
}

/** A change that should make k-chan pop up: an agent that was working (or asking) is now done. */
export const isFinish = (c) => c.to === "done" && (c.from === "working" || c.from === "blocked");

/** The shown terminal was looked at (done → idle) or picked up again: the window can go. */
export const isSeen = (c) => c.from === "done" && c.to !== "done";

/** What to call a terminal in the bubble: its name, else the folder it runs in, else its address. */
export function labelOf(t) {
  if (t?.name) return t.name;
  const cwd = t?.cwd || t?.foreground?.cwd;
  if (cwd) return cwd.split(/[\\/]/).filter(Boolean).pop() || t.address;
  return t?.address ?? "?";
}

// ---------------------------------------------------------------- the character's states
// Like an animator: herdr-core's four statuses map onto the character's states (`map`), an agent
// can put its terminal in one of the character's own states for a while (`k-chan state <name>`),
// and `transitions` play a state once on the way from one state to another.

/** The four herdr-core statuses; every character has them. Only `done` pops the window up. */
export const BUILTIN_STATES = {
  idle: { popup: false, describe: "閒著,沒在做事" },
  working: { popup: false, describe: "正在做事" },
  blocked: { popup: true, notify: true, describe: "在等使用者決定 / 回答" },
  done: { popup: true, notify: true, describe: "做完了,等使用者來看" },
  move: { popup: false, describe: "走路:通知時跑過去、再走回原位(往右走的圖,往左自動鏡像)" },
  drag: { popup: false, describe: "被拖著走(往右的圖,往左自動鏡像)" },
};

/** All of a character's states by name: the four built-in ones (its own settings over them) and its own. */
export function statesOf(character) {
  const own = character?.states && typeof character.states === "object" ? character.states : {};
  const all = {};
  for (const [k, v] of Object.entries(BUILTIN_STATES)) all[k] = { ...v, ...(own[k] || {}), builtin: true };
  for (const [k, v] of Object.entries(own)) {
    if (!all[k] && /^[\w-]{1,40}$/.test(k) && v && typeof v === "object") all[k] = { popup: false, ...v };
  }
  return all;
}

/** Whether an agent may put its terminal in this state: only states the character defines. */
export function checkState(character, name) {
  const states = statesOf(character);
  return { ok: Object.hasOwn(states, name), names: Object.keys(states) };
}

/** The character state a herdr status shows as (`map`, else the same name). */
export function mapStatus(character, herdr) {
  const m = character?.map?.[herdr];
  return m && Object.hasOwn(statesOf(character), m) ? m : herdr;
}

/** How long an agent's own state lasts without being said again. */
export const OVERRIDE_MS = 10 * 60 * 1000;

/** The state a terminal shows: what its agent said (if still fresh and defined), else its herdr status mapped. */
export function effectiveState(character, herdr, override, now = Date.now(), ttl = OVERRIDE_MS) {
  if (override && now - override.t < ttl && checkState(character, override.state).ok) return override.state;
  return herdr ? mapStatus(character, herdr) : null;
}

/** The state to play once between `from` and `to`, or null: the first transition that matches (`from: "*"` is any state). */
export function transitionFor(character, from, to) {
  const states = statesOf(character);
  for (const t of Array.isArray(character?.transitions) ? character.transitions : []) {
    if (!t || t.to !== to || !(t.from === "*" || t.from === from)) continue;
    if (!t.via || t.via === to || !Object.hasOwn(states, t.via)) continue;
    return { via: t.via, exitAfter: Number.isFinite(t.exitAfter) && t.exitAfter > 0 ? t.exitAfter : null };
  }
  return null;
}

/**
 * Whether entering `to` from `from` pops the window up: the state says `popup`, except a terminal
 * that was only idle becoming done (nothing was being waited for).
 */
export function popsUp(character, from, to) {
  if (!from || from === to) return false;
  if (to === "done" && from === "idle") return false;
  return !!statesOf(character)[to]?.popup;
}

export const DEFAULT_LINES = {
  done: ["{name} 做完了~ 來看看吧!", "報告!{name} 完成囉!", "{name} 好了,換你了~"],
  working: ["{name} 努力中…"],
  blocked: ["{name} 在等你決定~"],
  idle: ["{name} 閒著"],
};

/** Picks a line for the state (the character's own, else the defaults) and fills in {name}. */
export function pickLine(state, name, character, rand = Math.random) {
  const def = character?.states?.[state];
  const own = def?.lines;
  const fallback = DEFAULT_LINES[state] || [def?.describe ? `{name}:${def.describe}` : `{name}:${state}`];
  const lines = Array.isArray(own) && own.length ? own : fallback;
  const line = lines[Math.floor(rand() * lines.length) % lines.length];
  return String(line).replaceAll("{name}", name);
}

/**
 * What the character says on entering a state: { line, voice }. When the state's own lines and voice
 * files come in the same number, they go together (line i is voice file i: recorded lines); else
 * each is picked by itself (voice files that aren't the lines, e.g. a chime).
 */
export function pickSaying(state, name, character, rand = Math.random) {
  const def = character?.states?.[state];
  const lines = Array.isArray(def?.lines) ? def.lines : [], voice = Array.isArray(def?.voice) ? def.voice : [];
  if (lines.length && lines.length === voice.length) {
    const i = Math.floor(rand() * lines.length) % lines.length;
    return { line: String(lines[i]).replaceAll("{name}", name), voice: voice[i] };
  }
  return { line: pickLine(state, name, character, rand), voice: pickVoice(state, character, rand) };
}

/** A character id as a folder name (characters/<id>/), or null. */
export const charId = (v) => (typeof v === "string" && /^[\w.-]{1,60}$/.test(v) && !/^\.+$/.test(v) ? v : null);

/** A file a repo's character lists, as a safe relative path inside its folder (no "..", no root), or null. */
export function safeRel(rel) {
  if (typeof rel !== "string" || !rel || rel.length > 200) return null;
  const parts = rel.replace(/\\/g, "/").split("/");
  if (parts.some((p) => !p || p === "." || p === "..") || /^[A-Za-z]:$/.test(parts[0])) return null;
  return parts.join("/");
}

/**
 * Checks a character pack before it is installed (`watch.mjs add-character`): its character.json
 * (`def`) and the files it lists, through sizeOf(rel) → bytes, or -1 when missing.
 * { errors, warnings, files }: files are the safe relative paths to copy (character.json aside).
 */
export const PACK_IMAGE = [".webp", ".png", ".gif", ".svg"], PACK_SOUND = [".ogg", ".wav", ".mp3", ".m4a"];
export function checkPack(def, sizeOf, max = 4 << 20) {
  const errors = [], warnings = [], files = new Set();
  if (!def || typeof def !== "object" || !def.states || typeof def.states !== "object") {
    return { errors: ["character.json needs a \"states\" object"], warnings, files: [] };
  }
  const file = (state, kind, rel, exts) => {
    const safe = safeRel(rel);
    if (!safe) return errors.push(`${state}: ${kind} "${rel}" must be a path inside the pack folder`);
    if (!exts.includes(safe.slice(safe.lastIndexOf(".")).toLowerCase())) return errors.push(`${state}: ${kind} ${safe} must be ${exts.join(" / ")}`);
    const n = sizeOf(safe);
    if (n < 0) return errors.push(`${state}: ${kind} ${safe} is missing`);
    if (n > max) return errors.push(`${state}: ${kind} ${safe} is over 4 MB`);
    files.add(safe);
  };
  for (const [name, st] of Object.entries(def.states)) {
    if (!/^[\w-]{1,40}$/.test(name)) { errors.push(`state name "${name}": letters, digits, - and _ only`); continue; }
    if (!st || typeof st !== "object") { errors.push(`${name}: must be an object`); continue; }
    if (st.anim) {
      const a = animOf(name, def);
      if (!a) errors.push(`${name}: anim needs a "file"`);
      else {
        file(name, "anim", a.file, PACK_IMAGE);
        if (st.anim.frames !== undefined && !a.frames) errors.push(`${name}: anim frames must be a number above 1`);
      }
    }
    for (const v of Array.isArray(st.voice) ? st.voice : st.voice ? [st.voice] : []) file(name, "voice", v, PACK_SOUND);
    if (st.lines !== undefined && (!Array.isArray(st.lines) || st.lines.some((l) => typeof l !== "string"))) errors.push(`${name}: lines must be a list of strings`);
  }
  for (const s of ["idle", "working", "blocked", "done"]) {
    if (!def.states[s]?.anim) warnings.push(`${s} has no anim: the window shows the default drawing for it`);
  }
  return { errors, warnings, files: [...files] };
}

/** Picks one of the character's voice files for the state (relative to its folder), or null. */
/**
 * The short reply to show for an agent's answer: its first sentence, without markdown, at most
 * `max` characters (… when cut). "" when there is no text.
 */
export function slugOf(text, max = 40) {
  if (typeof text !== "string") return "";
  const lines = text.replace(/```[\s\S]*?```/g, " ").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^(\||-{3,}|>)/.test(l));
  let s = lines.find((l) => !l.startsWith("#")) || lines[0] || "";   // a heading only when there is nothing else
  s = s.replace(/^#+\s*|^[-*+]\s+|^\d+\.\s+/, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")              // [text](url) → text
    .replace(/`([^`]*)`/g, "$1").replace(/\*\*|__|~~/g, "").replace(/\s+/g, " ").trim();
  const end = s.search(/[。!?!?](?!\S*[)」』])|\.\s/);  // the first sentence (。!? ending it)
  if (end >= 0) s = s.slice(0, end + 1);
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

export function pickVoice(state, character, rand = Math.random) {
  const v = character?.states?.[state]?.voice;
  if (!Array.isArray(v) || !v.length) return null;
  return v[Math.floor(rand() * v.length) % v.length];
}

/**
 * A state's 2D animation, checked: { file, loop, frames, fps, frameWidth, frameHeight } for a
 * sprite sheet (frames left to right, then the next row), or { file, loop } for an image that
 * animates by itself (animated WebP / PNG / GIF). Null when the state has none.
 */
export function animOf(state, character) {
  const a = character?.states?.[state]?.anim;
  if (!a) return null;
  const spec = typeof a === "string" ? { file: a } : a;
  if (typeof spec.file !== "string" || !spec.file) return null;
  const out = { file: spec.file, loop: spec.loop !== false };
  const n = (v) => Number.isFinite(v) && v > 0;
  if (n(spec.frames) && n(spec.frameWidth) && n(spec.frameHeight)) {
    Object.assign(out, { frames: Math.floor(spec.frames), frameWidth: spec.frameWidth, frameHeight: spec.frameHeight, fps: n(spec.fps) ? spec.fps : 12 });
  } else if (n(spec.frames) && spec.frames > 1) {             // one row of equal frames: the page measures them
    Object.assign(out, { frames: Math.floor(spec.frames), fps: n(spec.fps) ? spec.fps : 12 });
  }
  return out;
}

// ---------------------------------------------------------------- spaces
// k-chan is off unless turned on for a Space (k-spaces' right-click menu → Enable Chan). config.json:
//   "spaces": { "<space id>": { "name", "path", "enabled", "background", "opacity", "states": { … } } }
// A terminal belongs to the enabled Space whose folder holds its cwd (the deepest one), else to
// the one whose name starts its `where` ("<space> / <tab>").

const norm = (p, win) => {
  let s = String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");
  return win ? s.toLowerCase() : s;
};

/** The id of the enabled Space a terminal belongs to, or null (then k-chan leaves it alone). */
export function spaceOf(t, spaces, win = false) {
  let best = null, bestLen = -1;
  const cwd = norm(t?.cwd || t?.foreground?.cwd, win);
  for (const [id, s] of Object.entries(spaces || {})) {
    if (!s?.enabled) continue;
    const p = norm(s.path, win);
    if (p && cwd && (cwd === p || cwd.startsWith(p + "/")) && p.length > bestLen) { best = id; bestLen = p.length; }
  }
  if (best) return best;
  const where = String(t?.where || "").split(" / ")[0].trim();
  for (const [id, s] of Object.entries(spaces || {})) if (s?.enabled && s.name && where && s.name === where) return id;
  return null;
}

/** The id of the Space (enabled or not) whose folder holds `dir`, or null. */
export function spaceAt(dir, spaces, win = false) {
  return spaceOf({ cwd: dir }, Object.fromEntries(Object.entries(spaces || {}).map(([k, v]) => [k, { ...v, enabled: true }])), win);
}

/**
 * The character a Space shows: its own `states` (set in the config window) over the character's,
 * field by field. Each state remembers which folder its anim / voice files are in (`_dirs`).
 */
export function lookFor(character, charDir, space, spaceDir) {
  const states = {};
  for (const [k, v] of Object.entries(character?.states || {})) states[k] = { ...v, _dirs: { anim: charDir, voice: charDir } };
  for (const [k, v] of Object.entries(space?.states || {})) {
    if (!v || typeof v !== "object") continue;
    const base = states[k] || { _dirs: { anim: charDir, voice: charDir } };
    const own = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== undefined && x !== ""));
    states[k] = { ...base, ...own, _dirs: { anim: own.anim ? spaceDir : base._dirs.anim, voice: own.voice ? spaceDir : base._dirs.voice } };
  }
  return { ...(character || {}), states };
}

/** A safe CSS color from config (#rgb, #rrggbb, #rrggbbaa), else null. */
export const colorOf = (c) => (typeof c === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c) ? c : null);

// behindOpacity (fade while the window you work in is under it) is off unless a Space asks (fadeBehind).
export const DEFAULT_OPACITY = { opacity: 1, behindOpacity: null, hoverOpacity: 1 };
export const BEHIND_OPACITY = 0.35;

/** How see-through a Space's window is, two ways: the background, and the character on it. */
export const DEFAULT_LOOK = { background: "#fdf6ff", bgOpacity: 0.85, charOpacity: 1, fadeBehind: false };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/**
 * A Space's look, checked: { background, bgOpacity (0–1), charOpacity (0.1–1), fadeBehind }. An older config
 * with one `opacity` for the whole window counts it as the background's.
 */
export function lookOfSpace(sp) {
  const bg = Number.isFinite(sp?.bgOpacity) ? sp.bgOpacity : Number.isFinite(sp?.opacity) ? sp.opacity : DEFAULT_LOOK.bgOpacity;
  const ch = Number.isFinite(sp?.charOpacity) ? sp.charOpacity : DEFAULT_LOOK.charOpacity;
  return { background: colorOf(sp?.background) || DEFAULT_LOOK.background, bgOpacity: clamp(bg, 0, 1), charOpacity: clamp(ch, 0.1, 1), fadeBehind: sp?.fadeBehind === true };
}

/** #rgb / #rrggbb (/ #rrggbbaa, its own alpha dropped) with an alpha, as rgba(); null for a bad color. */
export function rgbaOf(color, alpha) {
  const c = colorOf(color);
  if (!c) return null;
  let h = c.slice(1);
  if (h.length === 3) h = [...h].map((x) => x + x).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${+clamp(Number(alpha) || 0, 0, 1).toFixed(3)})`;
}

/**
 * The window spec to write: keeps what the helper wrote back (place, size, collapsed) from the
 * old spec, and never takes the keyboard. `reopen` pops it open again (not collapsed, not
 * minimized); without it the window only gets new data where it is.
 * The window is see-through where the page paints nothing (`transparent`): the page draws the
 * background and the character with their own opacity. The whole window can still fade (opacity),
 * and, if asked (behindOpacity), more so when the window you work in is under it; solid under the mouse.
 */
export function nextSpec(old, { html, data, place, look = {}, reopen = true, transparent = true, size = WIN }) {
  const spec = { ...(old || {}) };
  spec.title = "k-chan";
  spec.html = html;
  spec.data = data;
  spec.topmost = true;
  spec.frame = false;
  spec.focus = false;
  spec.transparent = transparent;                            // the page paints its own half-clear background
  spec.pointer = look.gaze !== false;                        // the character looks at the mouse (config.window.gaze)
  if (reopen || !old) {
    spec.collapsed = false;
    spec.minimized = false;
  }
  for (const k of Object.keys(DEFAULT_OPACITY)) {            // whole-window see-through (config.window can change it)
    const v = look[k];
    if (Number.isFinite(v)) spec[k] = Math.min(1, Math.max(0.1, v));
    else if (DEFAULT_OPACITY[k] == null) delete spec[k];
    else spec[k] = DEFAULT_OPACITY[k];
  }
  if (!old || old.width !== size.width || old.height !== size.height) {   // another size (an older one, another character)
    if (old && Number.isFinite(old.y) && Number.isFinite(old.height)) spec.y = old.y - (size.height - old.height);   // keeps its bottom edge
    spec.width = size.width;
    spec.height = size.height;
  }
  if (!old) {
    if (place && Number.isFinite(place.x) && Number.isFinite(place.y)) { spec.x = place.x; spec.y = place.y; }
  }
  return spec;
}

/** Bottom-right corner of a screen of the given size, with a margin. */
/** The character window's size: the bubble, the character and the row of buttons. */
export const WIN = { width: 260, height: 340 };
/** A tall character (frames over 1.15 times as high as wide: full body) gets a taller window. */
export const TALL = { width: 260, height: 460 };
export const CHAR_H = 196;                                   // the character area in a WIN-sized window
export function winSize(def) {
  const a = def?.states?.idle?.anim;
  return a && a.frameWidth > 0 && a.frameHeight / a.frameWidth > 1.15 ? TALL : WIN;
}

export function cornerPlace(screen, w = WIN.width, h = WIN.height, margin = 24) {
  if (!screen || !(screen.width > w) || !(screen.height > h)) return null;
  return { x: screen.width - w - margin, y: screen.height - h - margin - 40 };
}

// ---- one character window per Space
/** The k-float window name for a Space's character (null: no Space, e.g. `show` outside one). */
export function windowName(space) {
  return space ? "k-chan-w-" + String(space).replace(/[^\w.-]/g, "_") : "k-chan-w";
}

/**
 * Where a new window goes when it has no place of its own: the base corner, else the first slot to
 * its left (then the row above) that no open window covers.
 */
export function stackPlace(base, open, w = WIN.width, h = WIN.height, gap = 12) {
  if (!base) return null;
  const free = (p) => !open.some((o) => Number.isFinite(o?.x) && Number.isFinite(o?.y) && Math.abs(o.x - p.x) < w && Math.abs(o.y - p.y) < h);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 8; i++) {
      const p = { x: base.x - i * (w + gap), y: base.y - row * (h + gap) };
      if (p.x < 0 || p.y < 0) break;
      if (free(p)) return p;
    }
  }
  return base;
}

/** The windows to close so a new one fits under `max`: the ones popped up longest ago. */
export function overLimit(wins, max) {
  const n = Math.max(1, Math.floor(max) || 1);
  return [...wins].sort((a, b) => a.at - b.at).slice(0, Math.max(0, wins.length - n + 1)).map((w) => w.key);
}

// ---- notifying: run to where you'll see it, stay a moment, go idle and walk back
/** Whether entering this state is a notification (the window travels; built in: done, blocked). */
export function isNotify(character, state) {
  return !!statesOf(character)[state]?.notify;
}

/**
 * Where a notification goes: on the screen holding the window's home (else the first screen),
 * "top" (default: top middle) or "center". Screens are k-float's screens.json, logical pixels.
 */
export function notifySpot(screens, home, place = "top", w = WIN.width, h = WIN.height) {
  const list = Array.isArray(screens) ? screens.filter((s) => s && [s.x, s.y, s.width, s.height].every(Number.isFinite)) : [];
  if (!list.length) return null;
  const cx = (home?.x ?? 0) + w / 2, cy = (home?.y ?? 0) + h / 2;
  const s = list.find((s) => cx >= s.x && cx < s.x + s.width && cy >= s.y && cy < s.y + s.height) || list[0];
  const x = Math.round(s.x + (s.width - w) / 2);
  const y = place === "center" ? Math.round(s.y + (s.height - h) / 2) : Math.round(s.y + 48);
  return { x, y };
}

/** How long the walk takes: about 1 px per ms, between 0.5 and 2.5 s. 0: already there. */
export function travelMs(from, to) {
  if (!from || !to) return 0;
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return d < 8 ? 0 : Math.round(Math.min(2500, Math.max(500, d)));
}

/** Which way the character faces walking from → to (walk art faces right; left is its mirror). */
export const facing = (from, to) => (to && from && to.x < from.x ? "left" : "right");

// ---- a real voice: a text-to-speech command from config.json voice.tts
/**
 * The command line for config `voice.tts.command` (an array: program, then arguments; `{text}` and
 * `{out}` are filled in, no shell). null when it isn't a usable array of strings.
 */
export function ttsArgs(command, text, out) {
  if (!Array.isArray(command) || !command.length || !command.every((a) => typeof a === "string" && a.length < 500)) return null;
  const t = String(text || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 300);
  if (!t) return null;
  return command.map((a) => a.split("{text}").join(t).split("{out}").join(out));
}

// ---- levels (a character with "levels": true in its character.json, e.g. the cat): what the agent and
// you do with it gives experience; enough of it and it levels up.
export const XP = { talk: 10, commit: 20, merge: 40, eat: 5, pet: 3 };
export const XP_WHY = { talk: "對話", commit: "commit", merge: "merge", eat: "餵食", pet: "摸摸" };
/** Experience from this level to the next. */
export function needFor(level) { return 40 + 20 * Math.max(1, level); }
/** { level, xp } plus amount: the new { level, xp, up } (up: levels gained). */
export function addXp(st, amount) {
  let level = Number.isFinite(st?.level) && st.level >= 1 ? Math.floor(st.level) : 1;
  let xp = (Number.isFinite(st?.xp) && st.xp >= 0 ? st.xp : 0) + Math.max(0, amount || 0), up = 0;
  while (xp >= needFor(level)) { xp -= needFor(level); level++; up++; }
  return { level, xp, up };
}

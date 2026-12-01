// k-files: saving an edited file without overwriting someone else's change, and the file tree's
// icon colors. Pure parts; tests/k-files-edit.test.js.

// The editor works in \n; a file that used \r\n gets it back when saved.
export const eolOf = (text) => (String(text ?? "").includes("\r\n") ? "\r\n" : "\n");
export const withEol = (value, eol) => (eol === "\r\n" ? value.replace(/\r?\n/g, "\r\n") : value);

// Writes `text` if the file still holds `expected` (what was read, or null for a new file).
// { ok: true } | { conflict: true, disk } (disk: what is there now, null = deleted) | { error }.
// `write` is Herdr's writeTextFile (rejects on a stale snapshot), `read` its readTextFile.
export async function saveText(path, text, expected, { read, write }) {
  try {
    await write(path, text, expected);
    return { ok: true };
  } catch (e) {
    let disk;
    try { disk = await read(path); } catch { return { error: String(e?.message ?? e) }; }
    if (disk === text) return { ok: true }; // someone already wrote the same thing
    if (disk !== expected) return { conflict: true, disk };
    return { error: String(e?.message ?? e) };
  }
}

// Why a file opens read-only, or null when it can be edited.
export function readOnlyReason({ on, truncated }) {
  if (on) return `read-only · on ${on}`;
  if (truncated) return "read-only · too large to edit";
  return null;
}

// Theme color names for a file's icon, by extension (folders keep their own color).
const GROUPS = [
  ["ansi3", "js mjs cjs jsx ts mts cts tsx"],
  ["ansi4", "md markdown mdx mkd txt rst adoc org"],
  ["ansi2", "json jsonc json5 yaml yml toml ini cfg conf env xml lock"],
  ["ansi5", "py rs go c h cc cpp hpp cs java kt swift rb php lua dart zig ex exs hs ml scala r jl"],
  ["ansi6", "sh bash zsh fish ps1 psm1 bat cmd nu"],
  ["ansi1", "html htm css scss sass less vue svelte astro"],
  ["working", "png jpg jpeg gif webp svg ico bmp avif mp4 mov webm mp3 wav ogg"],
];
const COLOR = new Map(GROUPS.flatMap(([c, exts]) => exts.split(" ").map(e => [e, c])));
export function iconColor(name) {
  const n = String(name ?? "").toLowerCase();
  if (n === "dockerfile" || n === "makefile") return "ansi6";
  const dot = n.lastIndexOf(".");
  return dot > 0 ? COLOR.get(n.slice(dot + 1)) ?? null : null;
}

// k-chan (herdr-essentials' k-chan package: a character on the desktop that follows the agents).
// It is off unless turned on per Space, here in the Space menu: Enable / Disable Chan, Show Chan
// (call its window back after it closed: where it was, the agent's state now), and
// Chan config… (background, opacity, the states' animation, voice and lines). Both run the
// watcher, <App home>/tools/k-chan/watch.mjs, with node; left out when that file isn't there.
// A Space on another machine works too: this computer's watcher sees its terminals through hc
// (back/t7) and pops up here, on the screen you are looking at.
import { exec, readTextFile, appHome, notify } from "herdr";

export const chan = { tool: false, spaces: {} };
const home = () => appHome().replace(/[\\/]+$/, "");
const watcher = () => `${home()}/tools/k-chan/watch.mjs`;

/** Is the watcher installed, and which Spaces have Chan on (its config.json). */
export async function loadChan() {
  try { chan.tool = (await readTextFile(watcher())) != null; } catch { chan.tool = false; }
  try { chan.spaces = JSON.parse((await readTextFile(`${home()}/data/k-chan/config.json`)) || "{}").spaces || {}; } catch { chan.spaces = {}; }
}

async function call(cmd, args) {
  let r = null;
  try { r = await exec("node", [watcher(), "--home", home(), cmd, ...args], { timeout: 20000 }); } catch (e) { r = { error: e }; }
  const out = String(r?.stdout || "").trim();
  if (r?.error || (r?.code && r.code !== 0)) {
    notify({ title: "k-chan failed", body: String(r?.stderr || r?.error?.message || r?.error || "").trim() || "Is node in PATH?" });
  } else if (out && cmd !== "config" && cmd !== "show") notify({ title: "k-chan", body: out });
}

/** The Space menu's k-chan items for target tg ({ id, name, path, machine }). */
export function chanItems(tg) {
  if (!chan.tool) return [];
  const on = !!chan.spaces[tg.id]?.enabled;
  const args = ["--space", tg.id, ...(tg.name ? ["--name", tg.name] : []), ...(tg.path ? ["--path", tg.path] : [])];
  return [
    { label: on ? "Disable Chan" : "Enable Chan", icon: "mods/k-spaces/smile.svg", hint: on ? "on" : "off", act: () => call(on ? "disable" : "enable", args), rule: true },
    ...(on ? [{ label: "Show Chan", icon: "mods/k-spaces/smile.svg", hint: "call it back", act: () => call("show", ["--space", tg.id, "--here"]) }] : []),
    { label: "Chan config…", icon: "mods/k-spaces/sliders.svg", hint: "k-chan", act: () => call("config", args) },
  ];
}

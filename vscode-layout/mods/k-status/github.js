// k-status: a space's GitHub repo from its git remote, the branch's page, and the count of
// open pull requests (gh when it is installed and signed in, else the anonymous REST API).
// Pure parts are exported for tests/k-status-github.test.js; nothing here touches Herdr.

// owner/repo from a remote URL, or null when the remote isn't github.com.
// https://github.com/o/r(.git), git@github.com:o/r.git, ssh://git@github.com(:22)/o/r.git, git://…
export function parseRemote(url) {
  const s = String(url ?? "").trim();
  if (!s) return null;
  let host, path;
  const scp = /^(?:[^@/\s]+@)?([^:/\s]+):(?!\/)(.+)$/.exec(s);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    let u;
    try { u = new URL(s); } catch { return null; }
    if (!/^(https?|ssh|git|git\+ssh|ssh\+git):$/i.test(u.protocol)) return null;
    host = u.hostname; path = decodeURIComponent(u.pathname);
  } else if (scp) { host = scp[1]; path = scp[2]; }
  else return null;
  if (!/^(www\.)?github\.com$/i.test(host)) return null;
  const parts = path.replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "").split("/");
  if (parts.length !== 2) return null;
  const [owner, repo] = parts, ok = /^[A-Za-z0-9_.-]+$/;
  if (!ok.test(owner) || !ok.test(repo) || repo === "." || repo === "..") return null;
  return { owner, repo };
}

// Which remote names the repo: origin, else the first one listed.
export function pickRemote(names) {
  const list = String(names ?? "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return list.includes("origin") ? "origin" : list[0] ?? null;
}

const seg = (s) => s.split("/").map(encodeURIComponent).join("/");
export const repoUrl = (r) => `https://github.com/${r.owner}/${r.repo}`;
export const branchUrl = (r, branch) => `${repoUrl(r)}/tree/${seg(branch)}`;
export const pullsUrl = (r) => `${repoUrl(r)}/pulls`;
// Search counts open PRs in one request (the pulls list would need paging).
export const searchPath = (r) => `search/issues?q=${encodeURIComponent(`repo:${r.owner}/${r.repo} is:pr is:open`)}&per_page=1`;

// A cache that asks at most once per `ttl` per key, one request at a time.
// get(key) gives what is known (undefined until the first answer; null = couldn't tell).
export class Cache {
  constructor(ttl, now = () => Date.now()) { this.ttl = ttl; this.now = now; this.map = new Map(); }
  get(key) { return this.map.get(key)?.value; }
  stale(key) {
    const e = this.map.get(key);
    return !e || (!e.pending && this.now() - e.at >= this.ttl);
  }
  // Starts `load()` when stale and gives its promise (settles after the value is stored);
  // null when there is nothing to do. A failed load stores null.
  ensure(key, load) {
    if (!this.stale(key)) return null;
    const e = this.map.get(key) ?? { value: undefined, at: 0 };
    e.pending = true;
    this.map.set(key, e);
    return Promise.resolve().then(load).then(v => v, () => null).then(value => {
      e.value = value; e.at = this.now(); e.pending = false;
    });
  }
}

// Open PR count: gh first (private repos, higher limits), then anonymous REST. null = unknown.
// `exec` is Herdr's (runs on this machine), `fetch` the global one.
export async function openPulls(r, { exec, fetch }) {
  try {
    const out = await exec("gh", ["api", searchPath(r), "--jq", ".total_count"], { timeout: 15000 });
    const n = Number(out.stdout.trim());
    if (out.code === 0 && out.stdout.trim() !== "" && Number.isInteger(n)) return n;
  } catch { /* no gh here */ }
  try {
    const res = await fetch(`https://api.github.com/${searchPath(r)}`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "herdr-k-status" } });
    if (res.status !== 200) return null;
    const n = JSON.parse(await res.text())?.total_count;
    return Number.isInteger(n) ? n : null;
  } catch { return null; }
}

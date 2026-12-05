// k-picker: matching a typed text against terminal addresses (pure, tested in tests/k-picker.test.js).

/** A terminal address matches the typed text: part of it (`t10`, `laptop/t1`), or this machine's
 *  `<name>/t10t` for a bare `t10t` (the name other machines use for this one isn't known here). */
export function byAddress(address, typed) {
  const a = String(address ?? "").toLowerCase(), q = String(typed ?? "").trim().toLowerCase();
  if (!a || !q || q.includes(" ")) return false;
  if (a.includes(q)) return true;
  const slash = q.indexOf("/");
  return slash > 0 && !a.includes("/") && a.startsWith(q.slice(slash + 1)) && q.slice(slash + 1) !== "";
}

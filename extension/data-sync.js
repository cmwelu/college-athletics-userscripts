// Keeps the school list up to date from the GitHub repo.
// The built-in list (data.js) is the fallback; a newer list downloaded from GitHub is saved in
// chrome.storage.local and used instead. Shared by popup.js and options.js.
"use strict";

const DATA_URL = "https://raw.githubusercontent.com/cmwelu/college-athletics-userscripts/main/data/extension-data.json";
const CHECK_EVERY_MS = 12 * 3600 * 1000;

const DataSync = (() => {
  const local = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  const get = async (keys) => { try { return local ? await local.get(keys) : {}; } catch { return {}; } };
  const set = async (items) => { try { if (local) await local.set(items); } catch { /* ignore */ } };

  const isHttpUrl = (u) => u === "" || /^https?:\/\/[^\s]+$/i.test(u);

  // Reject anything that isn't the shape we expect, so a bad download can never break the popup.
  function valid(d) {
    if (!d || d.format !== 1 || typeof d.version !== "string" || !Array.isArray(d.schools) || !Array.isArray(d.sports)) return false;
    if (d.schools.length < 500 || d.sports.length < 20) return false;
    const strings = (row, n) => Array.isArray(row) && row.length >= n && row.slice(0, n).every((x) => typeof x === "string");
    return d.sports.every((s) => strings(s, 4)) &&
      d.schools.every((r) => strings(r, 10) && r[0] && isHttpUrl(r[3]) &&
        r[8].split(";").every((part) => part === "" || /^\d+:[^\s:;]+$/.test(part)));
  }

  function bundled() {
    return { version: typeof DATA_VERSION === "string" ? DATA_VERSION : "built-in", updated: typeof DATA_UPDATED === "string" ? DATA_UPDATED : "",
      schools: SCHOOLS, sports: SPORTS, source: "built-in" };
  }

  // The list to use right now: the downloaded one if it's valid, otherwise the built-in one.
  async function current() {
    const { remoteData } = await get("remoteData");
    if (valid(remoteData)) return { ...remoteData, source: "GitHub" };
    return bundled();
  }

  // Download the latest list. Resolves to { status: "updated" | "unchanged" | "error", version, message }.
  async function checkNow() {
    await set({ lastCheck: Date.now() });
    try {
      const res = await fetch(DATA_URL, { cache: "no-cache" });
      if (!res.ok) throw new Error(`GitHub responded ${res.status}`);
      const d = await res.json();
      if (!valid(d)) throw new Error("downloaded list failed validation");
      const cur = await current();
      if (cur.version === d.version) return { status: "unchanged", version: d.version };
      await set({ remoteData: d });
      return { status: "updated", version: d.version };
    } catch (e) {
      return { status: "error", message: e.message || String(e) };
    }
  }

  // Called when the popup opens: check in the background if it's been a while.
  async function checkIfDue() {
    const { lastCheck } = await get("lastCheck");
    if (!lastCheck || Date.now() - lastCheck > CHECK_EVERY_MS) return checkNow();
    return { status: "skipped" };
  }

  async function lastCheck() { return (await get("lastCheck")).lastCheck || 0; }

  return { current, checkNow, checkIfDue, lastCheck, DATA_URL };
})();

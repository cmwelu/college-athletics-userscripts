#!/usr/bin/env node
// Visits athletics homepages from YOUR computer and records each site's platform and sport menu
// in data/probed.json, which build.js folds into the userscript.
//
// Why run it locally: many athletics sites (CloudFront/Cloudflare) block cloud servers, so the
// published list could only confirm ~860 sport menus. A home connection usually isn't blocked.
//
//   node tools/probe-sites.js                 # schools with no confirmed sport menu (~450)
//   node tools/probe-sites.js --school dordt  # only schools whose name contains "dordt"
//   node tools/probe-sites.js --all           # every school
//   node tools/probe-sites.js --force         # re-check even if probed in the last 30 days
//   then: node build.js   (bump @version in src/ first if you're publishing)
//
// Requires Node 18+ (built-in fetch). No dependencies.
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path");
const { schoolSports } = require("./classify.js");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "data/probed.json");
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const CONCURRENCY = Math.max(1, Math.min(8, +opt("--concurrency", 4)));
const SCHOOL = (opt("--school", "") || "").toLowerCase();
const MAX_AGE = 30 * 24 * 3600 * 1000;
// A regular browser User-Agent: many athletics CDNs refuse requests from obvious scripts.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "data/schools.js"), "utf8") + ";this.S=SCHOOLS;", ctx);
const overrides = fs.existsSync(path.join(ROOT, "data/overrides.json")) ? JSON.parse(fs.readFileSync(path.join(ROOT, "data/overrides.json"), "utf8")) : {};
const probed = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

const targets = ctx.S.filter(([name, , , home, , , loc, , sports]) => {
  const key = `${name}|${loc}`;
  if (!home || overrides[key]?.sports) return false;
  if (SCHOOL) return name.toLowerCase().includes(SCHOOL);
  if (!flag("--force") && probed[key] && Date.now() - Date.parse(probed[key].probed) < MAX_AGE) return false;
  return flag("--all") || !sports;
});
console.log(`Checking ${targets.length} school site(s), ${CONCURRENCY} at a time…`);

const decode = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;|&#x27;/g, "'").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
const bareHost = (h) => h.toLowerCase().replace(/^www\./, "");

function readMenu(html, base) {
  const links = {};
  const baseHost = bareHost(new URL(base).hostname);
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(m[1], base); } catch { continue; }
    if (bareHost(u.hostname) !== baseHost) continue;
    const mm = u.pathname.match(/^\/sports\/([a-z0-9-]+)(\/(index|schedule|roster))?\/?$/i);
    if (!mm || /^\d{4}$/.test(mm[1])) continue;
    const slug = mm[1].toLowerCase();
    const presto = (mm[3] || "").toLowerCase() === "index";
    const p = presto ? `/sports/${mm[1]}/index` : `/sports/${mm[1]}`;
    const d = (links[slug] ||= { path: p, texts: [] });
    if (presto) d.path = p;
    const t = decode(m[2]);
    if (t && t.length < 50 && !d.texts.includes(t)) d.texts.push(t);
  }
  return links;
}

function platformOf(html, finalUrl) {
  if (/prestosports|presto-sports/i.test(html) || /prestosports\.com/i.test(finalUrl)) return "presto";
  if (/sidearm/i.test(html)) return "sidearm";
  if (/wmt\.digital|wmt\.games|wmtdigital/i.test(html)) return "wmt";
  return "unknown";
}

async function probeOne([name, , , home, , , loc]) {
  const key = `${name}|${loc}`;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(home, { redirect: "follow", signal: ctrl.signal, headers: { "User-Agent": UA, Accept: "text/html,*/*", "Accept-Language": "en-US,en" } });
    const html = await res.text();
    if (!res.ok) return { key, status: `HTTP ${res.status}` };
    const finalUrl = res.url || home;
    const platform = platformOf(html, finalUrl);
    const sports = schoolSports(readMenu(html, finalUrl));
    const entry = { probed: new Date().toISOString(), status: "ok", platform };
    if (bareHost(new URL(finalUrl).hostname) !== bareHost(new URL(home).hostname)) entry.home = new URL(finalUrl).origin + "/";
    if (Object.keys(sports).length >= 3) entry.sports = sports; // fewer usually means a partial menu read
    return { key, entry };
  } catch (e) {
    return { key, status: e.name === "AbortError" ? "timeout" : (e.cause && e.cause.code) || e.message };
  } finally { clearTimeout(timer); }
}

(async () => {
  let i = 0, done = 0; const failed = [], noMenu = [];
  const save = () => fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(probed).sort()), null, 1) + "\n");
  async function worker() {
    while (i < targets.length) {
      const r = await probeOne(targets[i++]);
      if (r.entry) { probed[r.key] = r.entry; if (!r.entry.sports) noMenu.push(`${r.key} (${r.entry.platform})`); }
      else failed.push(`${r.key}: ${r.status}`);
      if (++done % 25 === 0) { console.log(`  ${done}/${targets.length}`); save(); }
      await new Promise((res) => setTimeout(res, 400)); // be polite
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  save();
  const withMenu = targets.length - failed.length - noMenu.length;
  console.log(`\nDone. ${withMenu} sport menus found, ${noMenu.length} sites reached without a readable menu, ${failed.length} failed.`);
  if (noMenu.length) console.log("\nReached, but no sport menu (platform still recorded):\n  " + noMenu.join("\n  "));
  if (failed.length) console.log("\nCouldn't load:\n  " + failed.join("\n  "));
  console.log(`\nSaved ${OUT}. Next: node build.js`);
})();

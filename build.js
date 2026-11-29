// Regenerates opponent-links.user.js (+ .meta.js) from:
//   src/opponent-links.template.js   the script
//   data/schools.js                  the verified school list
//   data/probed.json                 (optional) results of `node tools/probe-sites.js`
//   data/overrides.json              manual corrections — these win
// Usage: node build.js
// Remember to bump @version in the template so Tampermonkey picks up the update.
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path");
const P = (f) => path.join(__dirname, f);

const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(P("data/schools.js"), "utf8") + ";this.S=SCHOOLS;this.P=SPORTS;", ctx);
const SPORTS = ctx.P;
const sportIndex = Object.fromEntries(SPORTS.map((s, i) => [s[0], i]));

const readJson = (f) => (fs.existsSync(P(f)) ? JSON.parse(fs.readFileSync(P(f), "utf8")) : {});
const probed = readJson("data/probed.json");
const overrides = readJson("data/overrides.json");

// sports {name: path} -> "i:path;…"  (paths under /sports/ are stored relative, anything else absolute)
function encodeSports(sports) {
  return Object.entries(sports)
    .filter(([name]) => {
      if (!(name in sportIndex)) { console.warn(`  unknown sport name "${name}" — skipped`); return false; }
      return true;
    })
    .map(([name, p]) => [sportIndex[name], p.startsWith("/sports/") ? p.slice("/sports/".length) : p])
    .sort((a, b) => a[0] - b[0])
    .map(([i, p]) => `${i}:${p}`).join(";");
}

const stats = { probed: 0, overrides: 0 };
const fullRows = []; // same merged data, all columns, for the Chrome extension
const seenKeys = new Set();
const schools = ctx.S.map((row) => {
  const [name, short, nickname, home, division, conference, loc, plat, sports, aliases] = row;
  const key = `${name}|${loc}`;
  seenKeys.add(key);
  let r = { home, plat, sports };
  for (const [src, fix] of [["probed", probed[key]], ["overrides", overrides[key]]]) {
    if (!fix) continue;
    stats[src]++;
    if (fix.home) r.home = fix.home;
    // a probe that couldn't identify the platform shouldn't erase one we already know
    if (fix.platform && !(src === "probed" && fix.platform === "unknown")) r.plat = fix.platform;
    if (fix.sports && Object.keys(fix.sports).length) r.sports = encodeSports(fix.sports);
  }
  fullRows.push([name, short, nickname, r.home, division, conference, loc, r.plat, r.sports, aliases]);
  return [name, short, r.home, r.plat, r.sports, loc];
});
for (const k of Object.keys(overrides)) if (!k.startsWith("_") && !seenKeys.has(k)) console.warn(`  overrides.json: no school "${k}" in data/schools.js`);

const tpl = fs.readFileSync(P("src/opponent-links.template.js"), "utf8");
const out = tpl.replace("/*SCHOOLS_DATA*/[]", JSON.stringify(schools).replace(/\],\[/g, "],\n[")).replace("/*SPORTS_DATA*/[]", JSON.stringify(SPORTS));
fs.writeFileSync(P("opponent-links.user.js"), out);
// small header-only file Tampermonkey polls for new versions
fs.writeFileSync(P("opponent-links.meta.js"), out.slice(0, out.indexOf("// ==/UserScript==") + "// ==/UserScript==".length) + "\n");
// School list for the Chrome extension, which checks this file for updates.
// `version` is a content hash, so the file only changes when the data does.
{
  const crypto = require("crypto");
  const payload = { schools: fullRows, sports: SPORTS };
  const version = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 12);
  const file = P("data/extension-data.json");
  const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  const updated = prev && prev.version === version ? prev.updated : new Date().toISOString().slice(0, 10);
  fs.writeFileSync(file, JSON.stringify({ format: 1, version, updated, count: fullRows.length, ...payload }) + "\n");
  console.log(`wrote data/extension-data.json (version ${version}, ${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
}
console.log(`wrote opponent-links.user.js ${(out.length / 1024).toFixed(0)} KB, ${schools.length} schools` +
  ` (${stats.probed} updated from probed.json, ${stats.overrides} from overrides.json)`);

// Maps a site's sport menu link (slug + link text) to the canonical sports in data/schools.js.
// Port of the rules used to build data/schools.js, so local probes give the same answers.
"use strict";

const SKIP = /^(jv|club)|(^|-)jv(-|$)|club|saac|general|hall-of-fame|compliance|academics|athletic-training|sports-medicine|strength|community|band|spirit-squad|^spirit$|tickets|camps|recruit|fan|marketing|facilities|staff|news|schedule|roster|archive|media|nil|giving|shop|store|overwatch|valorant|league|rocket|smash|fortnite|call-of-duty|cod|hearthstone|madden|fifa|nba-2k|apex|chess/;

function gender(slug, text) {
  const s = slug.toLowerCase(), t = (text || "").toLowerCase();
  if (/^(mw|wm|coed|co-ed)[-_]/.test(s)) return "";
  if (/^(womens?|women|w)[-_]?/.test(s) && !s.startsWith("wrest") && !s.startsWith("water")) return "w";
  if (/^(mens?|men|m)[-_]?/.test(s) && !s.startsWith("mid") && !s.startsWith("mount")) return "m";
  if (t.includes("women") || t.includes("(w)") || t.includes("lady")) return "w";
  if (/\bmen'?s\b|\(m\)/.test(t)) return "m";
  return "";
}

const CHECKS = [
  ["beach", /beach|sand/], ["flag", /flag/], ["sprint", /sprint|^sfootball$/], ["football", /^football$|^fball$|^fb$/],
  ["basketball", /basketball|bball|bkb|^bb$|baskbl/], ["baseball", /^baseball|^bsb$|^base$/], ["softball", /softball|sball/],
  ["fieldhockey", /field-?hockey|fhockey|^fh$/], ["icehockey", /hockey|^ice$|^hky$/], ["soccer", /soccer|^soc$/],
  ["volleyball", /volleyball|vball|^vb$|^volley/], ["lacrosse", /lacrosse|lax/], ["wrestling", /wrest/],
  ["golf", /golf/], ["tennis", /tennis|^ten$/], ["swim", /swim|diving/], ["xctrack", /^xctrack$|cross-country-and-track/],
  ["xc", /cross|^xc$/], ["indoor", /indoor|^itrack|^itf$|track-ind|^itrk/], ["track", /track|^tf$|^trk$|outdoor/],
  ["gymnastics", /gymnast|^gym$/], ["rowing", /rowing|crew/], ["waterpolo", /water-?polo|wpolo/], ["fencing", /fenc/],
  ["rifle", /rifle/], ["bowling", /bowl/], ["equestrian", /equest/], ["skiing", /ski/], ["acro", /acrobatic|tumbling/],
  ["cheer", /cheer/], ["dance", /dance/], ["esports", /esport|e-sport/], ["rugby", /rugby/], ["squash", /squash/],
  ["triathlon", /triathlon/], ["sailing", /sail/], ["stunt", /^stunt$/], ["archery", /archery/], ["cycling", /cycl/],
  ["rodeo", /rodeo/], ["fishing", /fish|^bass$/], ["powerlifting", /powerlift/], ["clay", /clay|trap|sportshoot|shooting-sports/],
];

function kind(slug) {
  const s = slug.toLowerCase();
  const body = s.replace(/^(womens?|mens?|w|m)-?/, "");
  for (const cand of [s, body]) {
    const c = cand.replace(/^(womens?|mens?)-/, "");
    for (const [k, rx] of CHECKS) if (rx.test(c)) return k;
  }
  return null;
}

const SINGLE = { football: "Football", baseball: "Baseball", softball: "Softball", fieldhockey: "Field Hockey", beach: "Beach Volleyball",
  fencing: "Fencing", rifle: "Rifle", equestrian: "Equestrian", skiing: "Skiing", acro: "Acrobatics & Tumbling", cheer: "Cheerleading",
  dance: "Dance", esports: "Esports", triathlon: "Triathlon", sailing: "Sailing", stunt: "STUNT", sprint: "Sprint Football",
  archery: "Archery", cycling: "Cycling", rodeo: "Rodeo", fishing: "Bass Fishing", powerlifting: "Powerlifting", clay: "Clay Target" };
const GENDERED = {
  basketball: ["Men's Basketball", "Women's Basketball", null], icehockey: ["Men's Ice Hockey", "Women's Ice Hockey", "m"],
  soccer: ["Men's Soccer", "Women's Soccer", null], volleyball: ["Men's Volleyball", "Women's Volleyball", "w"],
  lacrosse: ["Men's Lacrosse", "Women's Lacrosse", null], wrestling: ["Wrestling", "Women's Wrestling", "m"],
  golf: ["Men's Golf", "Women's Golf", "both"], tennis: ["Men's Tennis", "Women's Tennis", "both"],
  swim: ["Men's Swimming & Diving", "Women's Swimming & Diving", "both"], xc: ["Men's Cross Country", "Women's Cross Country", "both"],
  track: ["Men's Track & Field", "Women's Track & Field", "both"], indoor: ["Men's Track & Field", "Women's Track & Field", "both"],
  xctrack: ["Men's Track & Field", "Women's Track & Field", "both"],
  gymnastics: ["Men's Gymnastics", "Women's Gymnastics", "w"], rowing: ["Men's Rowing", "Women's Rowing", "w"],
  waterpolo: ["Men's Water Polo", "Women's Water Polo", null], bowling: ["Men's Bowling", "Women's Bowling", "w"],
  rugby: ["Men's Rugby", "Women's Rugby", null], squash: ["Men's Squash", "Women's Squash", "both"],
  flag: [null, "Women's Flag Football", "w"] };
const PRIORITY = { track: 0, xctrack: 1, indoor: 2 };

// -> [[sportName, kind], ...]
function classify(slug, texts) {
  texts = texts || [];
  const text = texts.slice(0, 3).join(" ");
  if (SKIP.test(slug.toLowerCase())) return [];
  if (texts.slice(0, 2).some((t) => /\bclub\b|\bjv\b|junior varsity/i.test(t))) return [];
  let k = kind(slug);
  if (!k) for (const t of texts.slice(0, 2)) { k = kind(t.toLowerCase().replace(/[^a-z]+/g, "-")); if (k) break; }
  if (!k) return [];
  if (SINGLE[k]) return [[SINGLE[k], k]];
  const [men, women, def] = GENDERED[k];
  let g = gender(slug, text) || def;
  if (g === null) return [];
  const out = [];
  if ((g === "m" || g === "both") && men) out.push([men, k]);
  if ((g === "w" || g === "both") && women) out.push([women, k]);
  return out;
}

// links: { slug: { path, texts: [] } } -> { sportName: path }   (best page per sport)
function schoolSports(links) {
  const best = {};
  for (const [slug, d] of Object.entries(links)) {
    for (const [name, k] of classify(slug, d.texts)) {
      const key = [PRIORITY[k] || 0, gender(slug, (d.texts || [])[0] || "") ? 0 : 1];
      const cur = best[name];
      if (!cur || key[0] < cur.key[0] || (key[0] === cur.key[0] && key[1] < cur.key[1])) best[name] = { key, path: d.path };
    }
  }
  return Object.fromEntries(Object.entries(best).map(([n, v]) => [n, v.path]));
}

module.exports = { classify, schoolSports, gender };

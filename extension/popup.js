"use strict";

const MAX_RESULTS = 8;
const MAX_RECENT = 5;
const DIVISIONS = ["All", "D1", "D2", "D3", "NAIA"];

const $ = (id) => document.getElementById(id);
const input = $("query");
const list = $("results");
const hint = $("hint");

// chrome.* is missing if popup.html is opened as a plain page; fall back so it still works.
const hasChrome = typeof chrome !== "undefined" && chrome.storage;
const store = {
  async get(area, defaults) {
    if (!hasChrome) return defaults;
    try { return await chrome.storage[area].get(defaults); } catch { return defaults; }
  },
  async set(area, items) {
    if (!hasChrome) return;
    try { await chrome.storage[area].set(items); } catch { /* ignore */ }
  }
};

let schools = [];
let sports = [];
let settings = { openIn: "new", division: "All" };
let recent = [];            // school ids (home URLs)
let mode = "school";        // "school" | "sport"
let chosenSchool = null;
let items = [];             // currently rendered selectable entries
let selected = 0;
let pageMode = "home";      // "home" | "schedule" | "roster" (from words typed in the sport search)

// ---------- data ----------

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function hostOf(url) {
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return ""; }
}

function normalizeUrl(u) {
  u = String(u || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  return u;
}

// row: [name, short, nickname, home, division, conference, location, platform, sports, aliases]
// sports: "i:path;i:path" — i indexes SPORTS, path is relative to /sports/ (harvested from the school's own menu)
function makeSchool(row, custom = null) {
  const [name, short, nickname, home, division, conference, location, platform, sportsStr, aliases] = row;
  const url = normalizeUrl(home);
  const s = {
    type: "school", name, short: short && short !== name ? short : "", nickname, home: url,
    origin: url ? new URL(url).origin : "", host: hostOf(url),
    division, conference, location, platform, custom: !!custom,
    sportPath: custom ? custom.sportPath : null,
    sports: null
  };
  if (sportsStr) {
    s.sports = new Map();
    for (const part of sportsStr.split(";")) {
      const i = part.indexOf(":");
      const p = part.slice(i + 1);
      s.sports.set(Number(part.slice(0, i)), p.startsWith("/") ? p : "/sports/" + p); // absolute = custom site layout
    }
  }
  s.id = s.home || `${name}|${location}`;
  s.keys = {
    name: norm(name), short: norm(s.short), nickname: norm(nickname), aliases: norm(aliases),
    full: norm([name, s.short, nickname, location, aliases].join(" ")),
    host: s.host
  };
  return s;
}

// row: [display name, sidearm slug, presto code, aliases]
function makeSport([name, slug, presto, aliases], index) {
  return { type: "sport", index, name, slug, presto, keys: { name: norm(name), aliases: norm(aliases), full: norm(name + " " + aliases) } };
}

async function load() {
  const synced = await store.get("sync", { customSchools: [], openIn: "new", division: "All" });
  const local = await store.get("local", { recent: [] });
  settings.openIn = synced.openIn;
  settings.division = DIVISIONS.includes(synced.division) ? synced.division : "All";
  recent = local.recent;

  const custom = (synced.customSchools || []).map((c) => makeSchool(
    [c.name, "", c.mascot, c.domain, "Custom", "", "", "custom", "", c.aliases],
    { sportPath: c.sportPath || "/sports/{sport}" }));
  const customHosts = new Set(custom.map((c) => c.host));
  const data = await DataSync.current(); // newest list from GitHub, or the built-in one
  schools = custom.concat(data.schools.map((r) => makeSchool(r)).filter((s) => !s.host || !customHosts.has(s.host)));
  sports = data.sports.map((row, i) => makeSport(row, i));
}

// ---------- matching ----------

function scoreField(field, q, qWords, acronyms = false) {
  if (!field) return 0;
  if (field === q) return 100;
  if (field.startsWith(q)) return 80;
  const words = field.split(" ");
  if (qWords.every((qw) => words.some((w) => w.startsWith(qw)))) return words[0].startsWith(qWords[0]) ? 65 : 55;
  if (field.includes(q)) return 40;
  if (acronyms) {
    const acronym = words.filter((w) => !["of", "the", "and", "at"].includes(w)).map((w) => w[0]).join("");
    if (acronym.length > 1 && acronym === q.replace(/ /g, "")) return 60;
  }
  return 0;
}

function scoreItem(item, q) {
  const qWords = q.split(" ");
  const k = item.keys;
  let best = Math.max(
    scoreField(k.name, q, qWords, true),
    scoreField(k.short, q, qWords, true) * 0.98,
    scoreField(k.aliases, q, qWords) * 0.9,
    scoreField(k.nickname, q, qWords) * 0.7,
    scoreField(k.full, q, qWords) * 0.75,
    k.host && k.host.startsWith(q.replace(/ /g, "")) ? 50 : 0
  );
  // exact abbreviation ("unc", "bama") — but not an ordinary word of the school's own name
  if (k.aliases && k.aliases.split(" ").includes(q) && !k.name.split(" ").includes(q)) best = Math.max(best, 90);
  // small tie-breaker so e.g. "gators" lists Florida before smaller programs with the same nickname
  if (best && item.division) best += { D1: 0.3, D2: 0.2, D3: 0.1 }[item.division] || 0;
  return best;
}

function search(pool, raw) {
  const q = norm(raw);
  if (!q) return null;
  return pool
    .map((item) => ({ item, score: scoreItem(item, q) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || (a.item.index ?? 0) - (b.item.index ?? 0) || a.item.name.length - b.item.name.length || a.item.name.localeCompare(b.item.name))
    .slice(0, MAX_RESULTS)
    .map((r) => r.item);
}

function inDivision(s) {
  return settings.division === "All" || s.custom || s.division === settings.division;
}

// ---------- URLs ----------

const googleSearch = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

// Pages a sport row can open.
const PAGES = { home: "", schedule: "Schedule", roster: "Roster" };

// PrestoSports puts the academic year in schedule/roster URLs (e.g. /sports/wbkb/2026-27/schedule).
function prestoSeason(now = new Date()) {
  const y = now.getFullYear() - (now.getMonth() < 6 ? 1 : 0); // new season from July
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
}

// Appends /schedule or /roster to a sport's home path.
function pagePath(path, page) {
  if (page === "home") return path;
  if (/\/index$/.test(path)) return path.replace(/\/index$/, `/${prestoSeason()}/${page}`); // PrestoSports
  return path.replace(/\/$/, "") + "/" + page;                                               // Sidearm / WMT
}

// Returns { url, exact } — exact=false means we fall back to a search for that sport.
function sportTarget(school, sport, page = "home") {
  const label = sport.name + (PAGES[page] ? " " + PAGES[page].toLowerCase() : "");
  if (!school.origin) return { url: googleSearch(`${school.name} athletics ${label}`), exact: false };
  let path = null;
  if (school.sports && school.sports.has(sport.index)) path = school.sports.get(sport.index);
  else if (school.custom) path = school.sportPath.replace("{sport}", sport.slug);
  else if (school.platform === "presto" && sport.presto) path = `/sports/${sport.presto}/index`;
  else if (school.platform === "sidearm" || school.platform === "wmt") path = `/sports/${sport.slug}`;
  if (path) return { url: school.origin + pagePath(path, page), exact: true };
  return { url: googleSearch(`site:${school.host} ${label}`), exact: false };
}

// "wbb roster" -> { query: "wbb", page: "roster" }
function parsePage(raw) {
  let page = "home";
  const query = raw.replace(/\b(schedules?|sched|scores?|results?|calendar|roster|rosters)\b/gi, (w) => {
    page = /^ro/i.test(w) ? "roster" : "schedule";
    return " ";
  });
  return { query: query.replace(/\s+/g, " ").trim(), page };
}

// ---------- rendering ----------

function renderFilters() {
  const bar = $("filters");
  bar.innerHTML = "";
  bar.classList.toggle("hidden", mode !== "school");
  for (const d of DIVISIONS) {
    const b = document.createElement("button");
    b.textContent = d;
    b.className = d === settings.division ? "on" : "";
    b.addEventListener("click", () => {
      settings.division = d;
      store.set("sync", { division: d });
      selected = 0;
      renderFilters();
      render();
      input.focus();
    });
    bar.appendChild(b);
  }
}

function render() {
  const raw = input.value;
  list.innerHTML = "";
  items = [];

  if (mode === "school") {
    const pool = schools.filter(inDivision);
    const found = search(pool, raw);
    if (!found) {
      const rec = recent.map((id) => schools.find((s) => s.id === id)).filter(Boolean);
      if (rec.length) {
        addSection("Recent");
        rec.forEach(addRow);
      } else {
        addEmpty(`Search ${pool.length.toLocaleString()} schools by name, nickname, or abbreviation (e.g. “UNC”, “Gators”, “Bethel TN”).`);
      }
    } else if (!found.length) {
      const scope = settings.division === "All" ? "" : ` in ${settings.division}`;
      addEmpty(`No school${scope} matches “${raw}”. Enter searches the web instead.`);
      items.push({ type: "web", query: `${raw} athletics` });
    } else {
      found.forEach(addRow);
    }
  } else {
    const pool = chosenSchool.sports ? sports.filter((sp) => chosenSchool.sports.has(sp.index)) : sports;
    const { query, page } = parsePage(raw);
    pageMode = page;
    const found = search(pool, query) || pool;
    if (!query) {
      addRow({ type: "home", name: `${chosenSchool.name} Athletics home`, school: chosenSchool });
      addSection(chosenSchool.sports ? `Sports at ${chosenSchool.short || chosenSchool.name}` : "Sports");
    }
    found.forEach(addRow);
    if (raw.trim()) {
      const where = chosenSchool.host || "the web";
      if (!found.length) addEmpty(`No ${chosenSchool.sports ? "listed " : ""}sport matches “${raw}”.`);
      addRow({ type: "web", name: `Search ${where} for “${raw.trim()}”`,
        query: chosenSchool.host ? `site:${chosenSchool.host} ${raw.trim()}` : `${chosenSchool.name} athletics ${raw.trim()}` });
    }
  }

  selected = Math.min(selected, Math.max(items.length - 1, 0));
  highlight();
  updateHint();
}

function addSection(text) {
  const li = document.createElement("li");
  li.className = "section";
  li.textContent = text;
  list.appendChild(li);
}

function addEmpty(text) {
  const li = document.createElement("li");
  li.className = "empty";
  li.textContent = text;
  list.appendChild(li);
}

function addRow(item) {
  const index = items.length;
  items.push(item);

  const li = document.createElement("li");
  li.setAttribute("role", "option");
  li.dataset.index = index;

  const main = document.createElement("div");
  main.className = "main";
  const title = document.createElement("div");
  title.className = "title";
  title.textContent = item.name;
  const sub = document.createElement("div");
  sub.className = "sub";
  main.append(title, sub);
  li.appendChild(main);

  if (item.type === "school") {
    sub.textContent = [item.nickname, item.location, item.conference].filter(Boolean).join(" · ");
    sub.title = item.home || "No athletics website on file — Enter searches the web";
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = item.custom ? "custom" : item.division;
    li.appendChild(tag);
    const btn = document.createElement("button");
    btn.className = "sport-btn";
    btn.textContent = "Sport ›";
    btn.title = "Pick a sport (Tab)";
    btn.addEventListener("click", (e) => { e.stopPropagation(); chooseSchool(item); });
    li.appendChild(btn);
  } else if (item.type === "sport") {
    if (pageMode !== "home") title.textContent = `${item.name} ${PAGES[pageMode].toLowerCase()}`;
    const t = sportTarget(chosenSchool, item, pageMode);
    sub.textContent = t.exact ? t.url.replace(/^https?:\/\/(www\.)?/, "")
      : `Search ${chosenSchool.host || "the web"} for ${item.name}${PAGES[pageMode] ? " " + PAGES[pageMode].toLowerCase() : ""}`;
    const btns = document.createElement("span");
    btns.className = "page-btns";
    for (const pg of ["schedule", "roster"]) {
      const b = document.createElement("button");
      b.className = "sport-btn";
      b.textContent = PAGES[pg];
      b.title = `Open ${item.name} ${pg} (${pg === "schedule" ? "Shift" : "Alt"}+Enter)`;
      b.addEventListener("click", (e) => { e.stopPropagation(); activate(item, e, pg); });
      btns.appendChild(b);
    }
    li.appendChild(btns);
  } else if (item.type === "web") {
    sub.textContent = "Web search";
  } else if (item.type === "home") {
    sub.textContent = chosenSchool.home ? chosenSchool.home.replace(/^https?:\/\/(www\.)?/, "") : "No website on file — searches the web";
  }

  li.addEventListener("mousemove", () => { if (selected !== index) { selected = index; highlight(); } });
  li.addEventListener("click", (e) => activate(item, e));
  list.appendChild(li);
}

function highlight() {
  list.querySelectorAll("li[data-index]").forEach((li) => {
    const on = Number(li.dataset.index) === selected;
    li.classList.toggle("selected", on);
    li.setAttribute("aria-selected", on);
    if (on) li.scrollIntoView({ block: "nearest" });
  });
}

function updateHint() {
  const item = items[selected];
  const k = (s) => `<kbd>${s}</kbd>`;
  if (mode === "school") {
    hint.innerHTML = item && item.type === "school"
      ? `${k("Enter")} open site &nbsp; ${k("Tab")} pick a sport &nbsp; ${k("↑")}${k("↓")} move`
      : `${k("Enter")} ${item ? "search the web" : "open"} &nbsp; ${k("↑")}${k("↓")} move`;
  } else {
    const item2 = items[selected];
    hint.innerHTML = item2 && item2.type === "sport"
      ? `${k("Enter")} ${pageMode === "home" ? "sport page" : pageMode} &nbsp; ${k("⇧ Enter")} schedule &nbsp; ${k("Alt Enter")} roster`
      : `${k("Enter")} open page &nbsp; ${k("Backspace")} change school &nbsp; try “wbb roster”`;
  }
}

// ---------- actions ----------

function chooseSchool(school) {
  chosenSchool = school;
  mode = "sport";
  selected = 0;
  input.value = "";
  input.placeholder = "Search for a sport… (or Enter for home page)";
  $("chip-name").textContent = school.short || school.name;
  $("chip").classList.remove("hidden");
  $("step-school").classList.remove("active");
  $("step-sport").classList.add("active");
  renderFilters();
  render();
  input.focus();
}

function resetToSchool() {
  const prev = chosenSchool;
  mode = "school";
  chosenSchool = null;
  input.value = prev ? prev.name : "";
  input.placeholder = "Search for a school…";
  $("chip").classList.add("hidden");
  $("step-sport").classList.remove("active");
  $("step-school").classList.add("active");
  selected = 0;
  renderFilters();
  render();
  input.focus();
}

function schoolHome(s) {
  return s.home || googleSearch(`${s.name} athletics`);
}

function activate(item, event, page) {
  if (!item) return;
  const background = event && (event.ctrlKey || event.metaKey);
  if (!page) page = event && event.shiftKey ? "schedule" : event && event.altKey ? "roster" : pageMode;
  switch (item.type) {
    case "school": return go(schoolHome(item), item, background);
    case "home": return go(schoolHome(item.school), item.school, background);
    case "sport": return go(sportTarget(chosenSchool, item, page).url, chosenSchool, background);
    case "web": return go(googleSearch(item.query), null, background);
  }
}

async function go(url, school, background) {
  if (school) {
    recent = [school.id, ...recent.filter((d) => d !== school.id)].slice(0, MAX_RECENT);
    await store.set("local", { recent });
  }
  if (!hasChrome) { window.open(url, "_blank"); return; }
  if (background) {
    chrome.tabs.create({ url, active: false });
    return; // keep popup open so more tabs can be opened
  }
  if (settings.openIn === "current") chrome.tabs.update({ url });
  else chrome.tabs.create({ url });
  window.close();
}

// ---------- events ----------

input.addEventListener("input", () => { selected = 0; render(); });

input.addEventListener("keydown", (e) => {
  const item = items[selected];
  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      if (items.length) { selected = (selected + 1) % items.length; highlight(); updateHint(); }
      break;
    case "ArrowUp":
      e.preventDefault();
      if (items.length) { selected = (selected - 1 + items.length) % items.length; highlight(); updateHint(); }
      break;
    case "Enter":
      e.preventDefault();
      activate(item, e);
      break;
    case "Tab":
    case "ArrowRight":
      if (mode === "school" && item && item.type === "school" &&
          (e.key === "Tab" || input.selectionStart === input.value.length)) {
        e.preventDefault();
        chooseSchool(item);
      } else if (e.key === "Tab") {
        e.preventDefault();
      }
      break;
    case "Backspace":
      if (mode === "sport" && input.value === "") { e.preventDefault(); resetToSchool(); }
      break;
    case "Escape":
      if (mode === "sport") { e.preventDefault(); resetToSchool(); }
      break;
  }
});

$("chip-clear").addEventListener("click", resetToSchool);
$("options-link").addEventListener("click", (e) => {
  e.preventDefault();
  if (hasChrome && chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
  else window.open("options.html");
});

load().then(() => {
  renderFilters(); render(); input.focus();
  // Check GitHub for a newer school list in the background; it's used the next time the popup opens.
  DataSync.checkIfDue();
});

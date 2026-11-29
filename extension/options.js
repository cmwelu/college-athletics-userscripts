"use strict";

const $ = (id) => document.getElementById(id);
const DEFAULT_SPORT_PATH = "/sports/{sport}";

async function getSettings() {
  return chrome.storage.sync.get({ customSchools: [], openIn: "new" });
}

function cleanDomain(d) {
  return d.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
}

async function renderList() {
  const { customSchools } = await getSettings();
  const body = $("custom-list");
  body.innerHTML = "";
  if (!customSchools.length) {
    body.innerHTML = '<tr><td colspan="4" style="color:var(--muted)">No custom schools yet.</td></tr>';
    return;
  }
  customSchools.forEach((s, i) => {
    const tr = document.createElement("tr");
    for (const v of [s.name, s.domain, s.sportPath || DEFAULT_SPORT_PATH]) {
      const td = document.createElement("td");
      td.textContent = v;
      tr.appendChild(td);
    }
    const td = document.createElement("td");
    const btn = document.createElement("button");
    btn.className = "link";
    btn.textContent = "Remove";
    btn.addEventListener("click", async () => {
      const cur = (await getSettings()).customSchools;
      cur.splice(i, 1);
      await chrome.storage.sync.set({ customSchools: cur });
      renderList();
    });
    td.appendChild(btn);
    tr.appendChild(td);
    body.appendChild(tr);
  });
}

$("add").addEventListener("submit", async (e) => {
  e.preventDefault();
  let sportPath = $("sportPath").value.trim() || DEFAULT_SPORT_PATH;
  if (!sportPath.startsWith("/")) sportPath = "/" + sportPath;
  if (!sportPath.includes("{sport}")) sportPath = sportPath.replace(/\/?$/, "/{sport}");

  const entry = {
    name: $("name").value.trim(),
    domain: cleanDomain($("domain").value),
    mascot: $("mascot").value.trim(),
    aliases: $("aliases").value.trim(),
    sportPath
  };
  if (!entry.name || !entry.domain) return;

  const { customSchools } = await getSettings();
  const next = customSchools.filter((s) => s.domain !== entry.domain);
  next.unshift(entry);
  await chrome.storage.sync.set({ customSchools: next });
  e.target.reset();
  $("status").textContent = `Saved ${entry.name}.`;
  setTimeout(() => ($("status").textContent = ""), 2500);
  renderList();
});

document.querySelectorAll('input[name="openIn"]').forEach((r) =>
  r.addEventListener("change", () => chrome.storage.sync.set({ openIn: r.value })));

getSettings().then(({ openIn }) => {
  const r = document.querySelector(`input[name="openIn"][value="${openIn}"]`);
  if (r) r.checked = true;
});
renderList();

// ---------- school list updates ----------
async function showDataInfo() {
  const d = await DataSync.current();
  const last = await DataSync.lastCheck();
  const when = last ? new Date(last).toLocaleString() : "never";
  $("data-info").textContent = `${d.schools.length.toLocaleString()} schools · list version ${d.version}` +
    (d.updated ? ` (updated ${d.updated})` : "") + ` · source: ${d.source} · last checked: ${when}`;
}
$("check-now").addEventListener("click", async () => {
  $("check-status").textContent = "Checking…";
  const r = await DataSync.checkNow();
  $("check-status").textContent = r.status === "updated" ? `Updated to ${r.version}.`
    : r.status === "unchanged" ? "Already up to date." : `Couldn't update: ${r.message}`;
  showDataInfo();
});
showDataInfo();

# Chrome Web Store submission — College Athletics Quick Search

Everything to paste into the [developer dashboard](https://chrome.google.com/webstore/devconsole),
in the order the forms ask for it. Upload `dist/college-athletics-quick-search-<version>.zip`
(built by `tools/package-extension.sh`).

---

## Store listing tab

**Name** (from the manifest): College Athletics Quick Search

**Summary** (from the manifest, 105/132 characters):
> Find any NCAA or NAIA college athletics site in seconds, then jump to a team's page, schedule, or roster.

**Description:**
```
Get to any college team's page, schedule or roster in a few keystrokes.

Click the toolbar icon (or press Alt+Shift+A), start typing a school, and press Enter to open its athletics website. Press Tab to pick a sport and go straight to that team's page.

• 1,315 programs: every NCAA Division I, II and III school and every NAIA member
• Search by name, nickname or abbreviation: “UNC”, “Gators”, “Bethel TN”
• Filter by D1, D2, D3 or NAIA
• Jump to a team's schedule or roster: type “wbb roster” or “football schedule”, use the Schedule/Roster buttons, or press Shift+Enter / Alt+Enter
• Only shows the sports each school actually sponsors, linked to the school's own pages
• Hold Ctrl/⌘ to open results in background tabs
• Add or correct schools yourself in Settings

Every athletics website in the list was opened and checked. The school list updates automatically from the project's public GitHub repository, so new websites and corrections arrive without reinstalling.

Privacy: no accounts, no tracking, no ads. The extension only stores your settings and recent schools in Chrome. Full policy: https://github.com/cmwelu/college-athletics-userscripts/blob/main/PRIVACY.md

Not affiliated with the NCAA, the NAIA, or any college or university.
```

**Category:** Productivity → Tools (or the closest sports/lifestyle category the dashboard offers)

**Language:** English (United States)

**Graphic assets** (all in `store/`):
| Field | File | Size |
|---|---|---|
| Store icon | `extension/icons/icon128.png` | 128×128 |
| Screenshot 1 | `store/screenshots/screenshot-1-search.png` | 1280×800 |
| Screenshot 2 | `store/screenshots/screenshot-2-sport.png` | 1280×800 |
| Screenshot 3 | `store/screenshots/screenshot-3-roster.png` | 1280×800 |
| Small promo tile | `store/promo-small-440x280.png` | 440×280 |

**Official URL:** leave blank (it requires a domain verified in Search Console)
**Homepage URL:** https://github.com/cmwelu/college-athletics-userscripts
**Support URL:** https://github.com/cmwelu/college-athletics-userscripts/issues

---

## Privacy practices tab

**Single purpose description:**
```
Lets users quickly find a college athletics program's website and open a specific team's page, schedule or roster.
```

**Permission justification — `storage`:**
```
Saves the user's settings (new tab vs. current tab, division filter, schools they add), their five most recently used schools, and a cached copy of the public school list so the popup opens instantly and works offline.
```

**Are you using remote code?** No, I am not using remote code.
Justification, if asked:
```
The extension downloads a JSON data file (the list of school athletics websites) from raw.githubusercontent.com. It is parsed as data and validated; no scripts are downloaded or executed. All code is included in the package.
```

**Data usage:** check **none** of the data categories (personally identifiable information,
health, financial, authentication, personal communications, location, web history, user
activity, website content). The extension collects none of them.

Then check all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:**
```
https://github.com/cmwelu/college-athletics-userscripts/blob/main/PRIVACY.md
```

---

## Distribution tab

**Visibility:** Unlisted is recommended to start: installable by anyone with the link, but not
shown in search. You can switch to Public later without resubmitting the code.

**Regions:** all regions (or just the United States).

---

## Publishing a new version later
1. Bump `"version"` in `extension/manifest.json` (the store rejects a version it has already seen).
2. `node build.js && tools/package-extension.sh`
3. Dashboard → Package → **Upload new package** → Submit for review.

School-list changes don't need a store update: the extension downloads them from GitHub.

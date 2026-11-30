# College Athletics Userscripts

Two tools for getting around college athletics websites:
- **[Opponent Roster & Schedule Links](#opponent-roster--schedule-links)**: a Tampermonkey
  userscript that adds roster and schedule links next to every opponent on a schedule page.
- **[College Athletics Quick Search](https://chromewebstore.google.com/detail/amaboeigjpgolhjfohcmppapinepinnh)**: a Chrome extension
  for jumping to any school's athletics site, team page, schedule or roster.

## Opponent Roster & Schedule Links

A [Tampermonkey](https://www.tampermonkey.net/) userscript for college athletics schedule
pages. Next to every opponent it adds **Roster** and **Schedule** buttons that open that
opponent's page for the same sport.

**[➜ Install](https://raw.githubusercontent.com/cmwelu/college-athletics-userscripts/main/opponent-links.user.js)**
(with Tampermonkey installed, this link opens its install screen). Tampermonkey checks
this repository for new versions automatically.

> In recent versions of Chrome, Tampermonkey also needs **Allow User Scripts** turned on
> (`chrome://extensions` → Tampermonkey → Details).

### How it works
- Works on Sidearm Sports schedule pages (`/sports/<sport>/schedule`), the layout most
  college athletics sites use. The sport is read from the page address.
- Each opponent is matched to a school by the link the schedule provides, or by name
  ("#15 Minnesota State-Mankato", "Dordt (Iowa)"). Rankings and state tags are ignored.
- Links use the opponent's own sport page when it is known, and a site search of that
  school's athletics domain when it isn't. Search links have a **dashed** outline.
- The school list is built into the script. When it can't tell how an opponent's site
  addresses its sport pages (often because the site blocks automated checks), the script
  loads that opponent's athletics homepage once in the background, looks at its sport menu,
  and upgrades the search buttons to direct links. Results are remembered for two weeks.

> **First run:** Tampermonkey asks permission the first time the script contacts another
> school's site. Choose **Always allow all domains** to avoid being asked for each school.
> If you deny it, everything still works; those opponents just keep their search buttons.

### School data
`data/schools.js` covers 1,315 programs: every NCAA Division I, II and III school and all
NAIA members (as of November 2026).
- Membership: the NCAA.com school directory and the NAIA's 2026–27 member list.
- Every athletics website was opened and checked. About 150 stale or wrong official links
  were replaced after a web search.
- For about 860 schools, sport page links were read from the school's own site menu.

Spot a wrong or missing school? [Open an issue](https://github.com/cmwelu/college-athletics-userscripts/issues)
with the school and its athletics site, or use the Tampermonkey menu on any schedule page:
**Report opponents without direct links** opens a pre-filled issue listing them.

### Improving the data from your own computer
Many athletics sites block cloud servers but not home connections, so running the probe
locally fills in sport menus the published list couldn't read:

```bash
node tools/probe-sites.js        # ~450 schools without a confirmed sport menu; takes a few minutes
node build.js                    # folds data/probed.json into the userscript
```

Options: `--school dordt` (just matching schools), `--all` (every school), `--force`
(ignore the 30-day cache). Node 18+ is required; there are no dependencies.

For a one-off fix, edit **`data/overrides.json`** (applied last, so it wins). Example for a
site with its own page layout:

```json
"Concordia University|NE": {
  "home": "https://www.cune.edu/athletics",
  "platform": "custom",
  "sports": { "Women's Basketball": "/athletics/teams/womens-basketball" }
}
```

The key is `name|location` exactly as in `data/schools.js`. `platform` is `sidearm`,
`presto`, `wmt`, `custom` or `unknown`, and each sport path gets `/schedule` or `/roster`
added to it. Sport names must match the list at the bottom of `data/schools.js`.

## Chrome extension: College Athletics Quick Search
**[➜ Install from the Chrome Web Store](https://chromewebstore.google.com/detail/amaboeigjpgolhjfohcmppapinepinnh)**
(installs sync to your other Chrome browsers and update automatically).

`extension/` is the extension's source. Click its icon (or press Alt+Shift+A), type a school, and
press Enter for its athletics site. Press Tab to pick a sport, and use Shift+Enter or Alt+Enter
(or type "roster" / "schedule") to open the team's schedule or roster.

- It uses the same school data as the userscript. `build.js` writes it to
  `data/extension-data.json`, which the extension downloads every 12 hours (when the popup
  opens), and to `extension/data.js`, the built-in fallback.
- To try local changes, load it via `chrome://extensions` → Developer mode → **Load unpacked** → `extension/`.
- Chrome Web Store: `tools/package-extension.sh` builds the upload zip in `dist/`. Listing text,
  privacy answers and images are in [`store/`](store/LISTING.md).

### Making changes
1. Edit `src/opponent-links.template.js`, `extension/`, `data/overrides.json`, or run the probe.
2. Bump `@version` in the template (Tampermonkey only updates when the version increases).
3. Run `node build.js`, which regenerates `opponent-links.user.js` and `opponent-links.meta.js`
   from the template, `data/schools.js`, `data/probed.json` and `data/overrides.json`.
4. Commit and push.

## Privacy
Neither tool collects personal information. See [PRIVACY.md](PRIVACY.md).

## License
[MIT](LICENSE)

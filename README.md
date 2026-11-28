# College Athletics Userscripts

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
- No network requests: the school list is built into the script.

### School data
`data/schools.js` covers 1,315 programs: every NCAA Division I, II and III school and all
NAIA members (as of November 2026).
- Membership: the NCAA.com school directory and the NAIA's 2026–27 member list.
- Every athletics website was opened and checked. About 150 stale or wrong official links
  were replaced after a web search.
- For about 860 schools, sport page links were read from the school's own site menu.

Spot a wrong or missing school? [Open an issue](https://github.com/cmwelu/college-athletics-userscripts/issues)
with the school and its athletics site.

### Making changes
1. Edit `src/opponent-links.template.js` or `data/schools.js`.
2. Bump `@version` in the template (Tampermonkey only updates when the version increases).
3. Run `node build.js`, which regenerates `opponent-links.user.js` and `opponent-links.meta.js`.
4. Commit and push.

## License
[MIT](LICENSE)

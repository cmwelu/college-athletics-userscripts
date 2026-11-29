# Privacy Policy

**College Athletics Quick Search** (Chrome extension) and **College Athletics: Opponent Roster &
Schedule Links** (userscript)

*Effective November 29, 2026*

## The short version
Neither tool collects, sells, or shares any personal information. There are no accounts, no
analytics, no ads, and no tracking.

## What the Chrome extension stores
The extension saves the following with Chrome's built-in storage (`chrome.storage`):

- **Your settings:** whether links open in a new or the current tab, your division filter, and
  any schools you add yourself. These use Chrome sync storage, so if Chrome sync is on, Chrome
  copies them to your other signed-in browsers. Google handles that sync under its own privacy
  policy.
- **Your five most recently used schools**, so they appear when the search box is empty. These
  stay on your device.
- **A copy of the school list** and the time it was last checked for updates. These stay on
  your device.

This information never leaves your browser except through Chrome's own sync.

## Network requests
- **School list updates:** about every 12 hours, when you open the popup, the extension
  downloads a public data file (the list of college athletics websites) from GitHub:
  `https://raw.githubusercontent.com/cmwelu/college-athletics-userscripts/main/data/extension-data.json`.
  This request contains nothing about you. As with any website, GitHub receives your IP address
  and browser information, which GitHub handles under the
  [GitHub Privacy Statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).
- **Links you choose to open:** clicking a result opens that school's athletics website, or a
  Google search when a school's exact page isn't known. Those sites have their own privacy
  policies.

The extension does not read the pages you visit, your browsing history, or your tabs.

## The userscript
The userscript runs only on college athletics schedule pages. To add roster and schedule links,
it may load an opponent school's public athletics homepage once and remember what it found on
your device for two weeks. It sends no information about you anywhere.

## Changes
Any changes to this policy will be posted here, in the project's public GitHub repository, with
a new effective date.

## Contact
Questions or concerns: [open an issue](https://github.com/cmwelu/college-athletics-userscripts/issues)
on the project's GitHub repository.

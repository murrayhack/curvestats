# AGENTS.md

Guidance for coding agents working in this repository. [PLAN.md](PLAN.md)
holds the design and the phases. This file covers what it does not: the
layering, the boundaries between modules, and how work gets verified.

## What this is

A browser extension for Firefox and Chrome that exports a player's match
results from [Curve Fever Pro](https://curvefever.pro) to JSON, optionally
imports the file into a Curve Fever leaderboard dashboard, and has a Quick
start button that creates a game room. It is used by a group of friends who
run their own leaderboard; the dashboard address is a per-user setting so
any group running the same dashboard can use it.

Curve Fever has no API for match history. The extension drives the game's
own web page: it clicks through the profile's Matches tab and reads the
DOM. Everything that knows the game's markup lives in `extension/export.js`
and the injected functions in `extension/background.js`. When the site
changes, those are the only places that should need to change; markup
assumptions anywhere else will break silently.

Firefox is the primary platform (signed builds via addons.mozilla.org).
Chrome runs the same code unpacked in developer mode. Code must keep working
in both: `chrome.*` APIs only, Manifest V3, nothing browser-specific outside
`manifest.json`.

## Status

Export, dashboard import and distribution are done (1.0.6, 2026-11-19).
Quick start with saved room presets is written (1.1.0, 2026-12-10); the
in-page parts were verified in the user's Chrome, the popup flow is
**unverified** until the user has tested it. Do not start a phase from PLAN.md
unless asked to.

## Layering

```
extension/popup.*       UI only: reads settings, sends a message to the background, closes
extension/options.*     Settings page: dashboard URL, Slack webhook, requests the site permissions
extension/background.js Finds/opens tabs and injects scripts; injected page functions
                        (quickStart, dropFile, readSessionStats) live here too; posts to Slack
extension/export.js     Injected into curvefever.pro: navigation, scraping, progress box, download
extension/manifest.json Permissions, background entry for both browsers, Firefox id
export-script.js        Original stand-alone console script, kept as-is
sign.sh                 Signs a Firefox build on AMO with keys from the macOS Keychain
```

1. The popup decides nothing that must survive it. The browser closes the
   popup as soon as another tab gets focus, so tab handling and injection
   happen in `background.js`, triggered by a message.
2. Game- and dashboard-markup knowledge stays in the injected code
   (`export.js`, `quickStart`, `dropFile`, `readSessionStats`). Prefer the game's stable
   `guide-*` element ids over text or class matching.
3. Functions passed to `chrome.scripting.executeScript({ func })` are
   serialised: they cannot use variables from the surrounding scope.
4. No build step and no dependencies. The `extension/` folder is what ships.

## Where verification happens

- **Here:** `node --check` on every `.js` file, and
  `npx web-ext lint --ignore-files "web-ext-artifacts/**" "icons/icon.html" "icons/twemoji/**"`
  in `extension/` (expect 0 errors; the two warnings about the ignored
  service worker key and Firefox for Android are known). The AMO API keys can
  be checked without signing (see TASKS.md, 2026-11-19).
- **By the user, or with Claude in Chrome:** anything that touches
  curvefever.pro or the dashboard (navigation, scraping, import, Quick
  start), and how the popup looks. When Claude in Chrome is connected and the
  user has signed in to the game, Claude can inspect the page and run the
  injected functions with `javascript_tool`; it cannot click the extension's
  popup. Don't create rooms or matches while testing unless asked. Say plainly that such changes
  are **unverified** and hand them over with test steps. When the user needs
  to report markup, ask for an element's outerHTML or a read-only console
  snippet.

## Silent failure modes worth designing against

Each of these fails without an error message, which is what makes it
expensive.

**Game markup changes.** Selectors stop matching and the export finds no
matches or clicks the wrong thing. It happened on 2026-11-19: a text search
for "Matches" hit a stats label instead of the tab. Use `guide-*` ids, check
visibility, and fail with a message in the on-page progress box.

**Popup closes mid-task.** Any code in `popup.js` after a tab switch never
runs. Keep popup handlers to "send a message, close".

**Firefox about:blank.** A new tab first reports a finished `about:blank`.
`waitForLoad` checks the URL's origin as well as the status.

**Firefox return values.** `executeScript({ files })` returns the file's last
expression; a function there throws "non-structured-clonable data". That is
why `export.js` ends with `undefined;`.

**Isolated world.** On the dashboard, the File must be created in the page's
own world (`world: 'MAIN'`) or the page's upload code cannot use it.

**Missing dashboard permission.** Without the optional host permission the
dashboard tab opens and nothing is imported. The popup shows "Save again to
allow access" when the permission is missing.

**Stale injected script.** `window.__cfRun` survives in an open curvefever.pro
tab after the extension is reloaded. Reload the game tab after updating the
extension.

**Clipboard without a click.** Browsers may refuse to copy without a user
gesture, and `navigator.clipboard.writeText` has been seen to hang instead of
rejecting. Race it against a timeout, then fall back to `execCommand`, then
to a button the user clicks.

**Dashboard lag.** The dashboard needs 10–15 s after an import before the
session stats include the new matches. Posting to Slack straight away would
post the previous numbers; `postSessionToSlack` reloads until the session's
end time reaches the newest exported match, and posts nothing otherwise.

**React-controlled inputs.** Setting `input.value` on the game's or the
dashboard's inputs is ignored by React. Use the native value setter from
`HTMLInputElement.prototype` and dispatch `input` and `change`.

**Signing an existing version.** AMO rejects a version it has already
signed. Bump `version` in `manifest.json` before `./sign.sh`.

## Style

Plain modern JavaScript (ES2022), two-space indent, single quotes, no
framework, no build. Comments explain *why*, not what. When a number looks
arbitrary from the code alone (timeouts, delays), the reason belongs next to
it.

Adding a dependency is a decision, not a detail: it goes in DECISIONS.md
with its reason. Pin versions (commit the lock file), so builds do not
change on their own.

## Documentation to keep current

The user wants every decision and every completed task on record. Update
these in the same change as the work, not afterwards.

- **`DECISIONS.md`** is the register of every decision, open choice and
  rejected option, each with an ID, a date, who decided it and a status.
  - A new decision gets the next free ID, a row in the index and an entry.
  - When a decision is overruled, **never delete or rewrite it.** Set its
    status to "Superseded by D-n", and have the new entry say "Supersedes
    D-m". The history of changed minds is the point.
  - Record Claude's suggestions that the user did not adopt as superseded
    or rejected too, so they are not proposed again without a new reason.
- **`TASKS.md`** is the log of completed work: dated, newest last, each item
  saying where the result lives (commit, file, or a change outside the
  repo). Changes made to the user's machine outside this repository belong
  here too. Keep its "Next" section current.
- **`PLAN.md`** holds the design, the phases and the longer reasoning.
  Results Claude could not check are marked **unverified** until the user
  confirms them; record the confirmation against the entry.
- **`README.md`** is for people installing and using the extension; update
  it when features or install steps change.

## Git

Commit subjects are imperative and under 50 characters. No `Co-Authored-By`
or Claude Code footer in commits or PR bodies. The repository is public
(`murrayhack/curvestats`): commits use the GitHub noreply address, and no
secrets, signed `.xpi` files or `.amo-upload-uuid` are committed.

Releases: bump the version, `./sign.sh`, copy the signed file to
`curvestats-X.Y.Z.xpi`, `gh release create vX.Y.Z curvestats-X.Y.Z.xpi`.

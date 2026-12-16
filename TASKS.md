# Tasks

A log of completed work, newest last. Each entry is dated and says where the
result lives: a commit, a file, or a change outside the repo. Decisions made
along the way are in [DECISIONS.md](DECISIONS.md); this file is what was
done.

Entries before 2026-12-10 were written afterwards, when the documentation
set was added. The repo's history was squashed on 2026-11-19 (D-17), so work
from before then lives in commit `b3fa094`.

## Done

### 2026-11-16: Export extension for Firefox

- Manifest V3 extension in `extension/`: popup (days back, max matches),
  `export.js` adapted from `export-script.js` with automatic navigation and
  an on-page progress box with Stop & download. In `b3fa094`.
- Fixed Firefox's "non-structured-clonable data" error: `export.js` ends with
  `undefined;`. In `b3fa094`.
- Icons: first a navy curve (D-8), then 🤒 🐍 📥 and 🥵 🐍 📥 emoji (D-9).
  Superseded on 2026-11-19.
- `sign.sh` signs unlisted on AMO with keys from the Keychain. In `b3fa094`.

#### Changes outside the repository, 2026-11-16

- Keychain entries `amo-api-key` and `amo-api-secret` (added by the user).
  Verified on 2026-11-19 with a read-only request to the AMO profile API.
- Add-on `curvestats@kodamera.se` created on addons.mozilla.org (unlisted),
  first signed by the user with `web-ext sign`.

### 2026-11-19: Navigation fix, dashboard import, release

- Profile button and Matches tab found by `guide-*` ids (D-11); confirmed by
  the user. Version 1.0.3. In `b3fa094`.
- "Open dashboard" checkbox, options page with the dashboard URL, background
  script that opens `/import` and feeds the file to the drop zone (D-12,
  D-13). Firefox fixes: wait for the real page, not about:blank; inject with
  `world: 'MAIN'`. Confirmed by the user. Versions 1.0.4 and 1.0.5. In
  `b3fa094`.
- Local date and time in the export filename (D-15). In `b3fa094`.
- README, `.gitignore`, public repo, Twemoji icon (D-16, D-17). Version
  1.0.6. In `b3fa094`.
- README: Chrome install via developer mode, confirmed working by the user
  (D-18). Commit `06a4037`.

#### Changes outside the repository, 2026-11-19

- Signed on AMO: 1.0.3, 1.0.4, 1.0.5, 1.0.6 (`.xpi` files in
  `extension/web-ext-artifacts/`, not committed).
- GitHub: created `murrayhack/curvestats` (public), release `v1.0.6` with
  `curvestats-1.0.6.xpi`, repo description and release notes updated for
  Chrome.
- GitHub: history squashed and force-pushed (main and tag `v1.0.6` moved to
  `b3fa094`). Old commits pruned locally.
- Local git config for this repo only: user.name "Alexander", user.email the
  GitHub noreply address.

### 2026-12-10: Quick start (phase 1) and documentation set

- Quick start button in the popup: opens or switches to Curve Fever and
  clicks Create room. **Unverified.** `extension/background.js`,
  `extension/popup.*`. Version 1.1.0. Not yet committed.
- Tab handling moved from the popup to the background script, fixing
  exports started when no game tab was open (D-19). **Unverified.** Same
  files.
- Documentation set: AGENTS.md, CLAUDE.md, PLAN.md, DECISIONS.md, TASKS.md;
  README gains Status, Quick start and links (D-22). Not yet committed.
- In the user's Chrome (Claude in Chrome, signed in by the user): verified
  `#guide-create-match-button` opens the Room settings dialog; read the
  dialog's structure; ran `readRoomSettings` and `quickStart` (test preset,
  no auto-create) from `background.js` in the page: all settings applied.
  Reset and closed the dialog; no room was created.
- Room presets (D-23, D-24, D-25): "Save from open dialog" and "Create room
  immediately" in the popup, preset applied by Quick start, password never
  stored. `extension/background.js`, `extension/popup.*`. Not yet committed.

### 2026-12-10: Commit 1.1.0, custom modifiers, password, invite link

- Commit `f6955b0`: Quick start with room presets and the documentation
  set, version 1.1.0. Signing was refused by AMO (403): the user has to accept
  the updated Firefox Add-on Distribution Agreement first. Not released.
- Custom modifiers in the preset, random room password, invite link copied
  to the clipboard with a fallback button (D-26, D-27, D-28). Version 1.2.0.
  `extension/background.js`, `extension/popup.js`, `extension/manifest.json`
  (`clipboardWrite`). Not yet committed.
- Tested in the user's Chrome: reading custom modifiers (including with the
  panel closed), applying a preset with Private, Unranked and custom
  modifiers, random password, finding the invite link after Create room, and
  the Copy invite link button (macOS clipboard checked). The automatic copy
  without a click failed in the page itself; with the extension's
  permission it is **unverified**.

#### Changes outside the repository, 2026-12-10

- Curve Fever, as the user: created two private test rooms with random
  passwords and left them straight away. Clipboard overwritten with a test
  string.

### 2026-12-10: Confirmations

- Confirmed by the user in Chrome, 2026-12-10: room presets and Quick start
  work.

### 2026-12-10: Release 1.2.0

- The user accepted AMO's updated Firefox Add-on Distribution Agreement.
- Signed 1.2.0 on AMO (includes the unreleased 1.1.0). Commit `9fec60b`.

#### Changes outside the repository, 2026-12-10

- GitHub: pushed `main`, release `v1.2.0` with `curvestats-1.2.0.xpi`.

### 2026-12-10: Confirmations after release

- Confirmed by the user in Firefox and Chrome: Quick start copies the invite
  link to the clipboard automatically (D-28).

### 2026-12-11: Custom powers and pickups in the preset

- `readRoomSettings` stores the switched-off icons of the custom powers and
  pickups panels; `quickStart` applies them; the popup summary says "custom
  powers" / "custom pickups" (D-29). `extension/background.js`,
  `extension/popup.js`. Version 1.3.0.
- Tested in the user's Chrome (Claude in Chrome): mapped both panels, switched
  off two powers and one pickup, read them back, closed the dialog, applied
  the preset with Quick start (no auto-create) and read the same settings
  back. No room created. The tab then stopped accepting the tool ("Cannot
  access a chrome-extension:// URL of different extension"), so the final
  reset-and-close of the dialog was not confirmed. **Unverified** through
  the popup.

### 2026-12-15: Post session stats to Slack

- "Post session to Slack" checkbox in the popup and a Slack webhook URL in
  the options; after the dashboard import, the background script waits for
  the last session to include the new matches, reads the six stat tiles and
  posts them (D-30). `dropFile` now resolves once the file is handed over.
  `extension/background.js`, `extension/options.*`, `extension/popup.*`.
  Part of the unreleased 1.3.0.
- Tested on the live dashboard in the user's Chrome (Claude in Chrome):
  `readSessionStats` reads the six tiles and the Standings title; fresh for a
  match at 10:18 in the 10:07–10:22 session, not fresh for "now". The Slack
  message JSON was checked locally. Nothing was imported or posted.
  **Unverified** end to end.

### 2026-12-15: Confirmation and signing of 1.3.0

- Confirmed by the user in Firefox (temporary add-on), 2026-12-15: "it
  worked" after testing the Slack post (D-30). Custom powers and pickups
  through the popup were not named separately.
- Signed 1.3.0 on AMO (`extension/web-ext-artifacts/`, not committed).

#### Changes outside the repository, 2026-12-15

- GitHub: pushed `main`, release `v1.3.0` with `curvestats-1.3.0.xpi`.

### 2026-12-15: Slack emoji from the dashboard hats

- Six player hats from the dashboard (`/hats/<key>.png`: chess-tower, top-hat,
  the-fist, unicorn, u-mad-bro, sword) recoloured the way the dashboard tints
  them (dark lines, colour by luminance) and scaled to 128×128 PNG for Slack
  emoji. Done with headless Chrome; not part of the extension.

#### Changes outside the repository, 2026-12-15

- `~/Downloads/curvefever-emoji/cf-{tower,hat,fist,unicorn,troll,sword}.png`.

## Next
### 2026-12-15: Player emoji in the Slack post

- Each player tile in the Slack post gets the player's emoji, looked up by
  the tile's hat; "Slack emoji per hat" option with the group's six emoji as
  the default (D-31). `extension/background.js`, `extension/options.*`.
  Version 1.3.1.
- Tested: hat keys read from the live dashboard's tiles in the user's Chrome;
  message text checked locally. **Unverified** in Slack.

### 2026-12-16: Slack post layout

- Confirmed by the user, 2026-12-16: the Slack post with player emoji works.
- Numeric tiles on one line ("Matches: 4"); "1 session", "1 of 1 session"
  and dates ("16 Dec") left out of the details.
  `extension/background.js`, still 1.3.1 (unreleased).
- Figure on the label's line, player and emoji below, for every field
  (Top rated, Most wins too); "Most session wins" left out (D-31). Test
  payload rebuilt; posted when the user asked.
- Test payload built from the live last session with `slackMessage` from
  `background.js` and posted with curl (HTTP 200).

#### Changes outside the repository, 2026-12-16

- Keychain entry `curvefever-slack-webhook` (added by the user): the Slack
  webhook URL, read by `security find-generic-password -s
  curvefever-slack-webhook -w` for curl tests. Never printed.
- Slack: two test posts of the 16 Dec 10:08–10:22 session (first layout,
  then figure-on-label-line without "Most session wins").

### 2026-12-16: Release 1.3.1

- Layout confirmed by the user in Slack ("do it" after the second test post).
- Signed 1.3.1 on AMO (`extension/web-ext-artifacts/`, not committed).

#### Changes outside the repository, 2026-12-16 (release)

- GitHub: pushed `main`, release `v1.3.1` with `curvestats-1.3.1.xpi`.

## Next

- User test of 1.3.0: set custom powers and pickups, Save again, Quick start.
- Still to check: an export started from a non-game tab with no game tab
  open (D-19).

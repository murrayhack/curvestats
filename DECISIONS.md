# Decisions

Every decision made for curvestats. IDs are in the order decisions were
recorded, and the date is when each was made. Nothing is deleted. When a
later decision overrules an earlier one, the earlier entry stays, its status
becomes **Superseded**, and it names what replaced it. [PLAN.md](PLAN.md)
has the longer reasoning; this file is the register.

Decisions from before 2026-12-10 were recorded afterwards, when the
documentation set was added, from the session that built the extension.

Status values:

- **Active:** in force.
- **Superseded by D-n:** overruled; D-n is what holds now.
- **Open:** a choice that has been named but not yet made.
- **Rejected:** considered and turned down. Kept so it is not proposed again
  without a new reason.

"Decided by" is who made the call: the user, or Claude as a recommendation
the user accepted without changing it.

## Index

| ID | Date | Decision | Status |
| --- | --- | --- | --- |
| D-1 | 2026-11-16 | Wrap the console export script in a browser extension | Active |
| D-2 | 2026-11-16 | One Manifest V3 codebase for Firefox and Chrome | Active |
| D-3 | 2026-11-16 | Plain JavaScript, no build step, no dependencies | Active |
| D-4 | 2026-11-16 | Navigate to the Matches tab automatically | Active |
| D-5 | 2026-11-16 | Progress box and Stop button on the page | Active |
| D-6 | 2026-11-16 | Sign Firefox builds as unlisted on AMO | Active |
| D-7 | 2026-11-16 | Keep AMO API keys in the macOS Keychain, read by sign.sh | Active |
| D-8 | 2026-11-16 | Icon: navy square with a curve | Superseded by D-9 |
| D-9 | 2026-11-16 | Icon: 🤒 🐍 📥 emoji (Apple), then 🥵 instead of 🤒 | Superseded by D-17 |
| D-10 | 2026-11-16 | Browser automation for Firefox (Playwright MCP or Selenium) | Rejected |
| D-11 | 2026-11-19 | Find the profile button and Matches tab by `guide-*` ids | Active |
| D-12 | 2026-11-19 | Open a configurable dashboard after an export | Active |
| D-13 | 2026-11-19 | Import into the dashboard by feeding its file input | Active |
| D-14 | 2026-11-19 | Minimum Firefox 140 | Active |
| D-15 | 2026-11-19 | Local date and time in the export filename | Active |
| D-16 | 2026-11-19 | Public repo murrayhack/curvestats, signed builds as GitHub Releases | Active |
| D-17 | 2026-11-19 | Icon from Twemoji graphics, history rewritten to drop Apple emoji | Active |
| D-18 | 2026-11-19 | Chrome: developer-mode install only, no Chrome Web Store | Active |
| D-19 | 2026-12-10 | Popup only sends messages; the background script does tab work | Active |
| D-20 | 2026-12-10 | Quick start, phase 1: create a room | Active |
| D-21 | 2026-12-10 | Quick start, phase 2: which room settings to apply, and how | Superseded by D-23 |
| D-22 | 2026-12-10 | Standard documentation set and commit conventions | Active |
| D-23 | 2026-12-10 | Room preset saved from the game's own dialog, applied by Quick start | Active |
| D-24 | 2026-12-10 | Never store the room password | Superseded by D-26 |
| D-25 | 2026-12-10 | Quick start creates the room straight away, with an opt-out | Active |
| D-26 | 2026-12-10 | Random room password on every Quick start | Active |
| D-27 | 2026-12-10 | Custom modifier values are part of the preset | Active |
| D-28 | 2026-12-10 | Copy the room's invite link when the room is created | Active |
| D-29 | 2026-12-11 | Custom powers and pickups are part of the preset, stored as the switched-off icons | Active |
| D-30 | 2026-12-15 | Post the last session's six stat tiles to Slack after the dashboard import | Active |
| D-31 | 2026-12-15 | Player emoji in the Slack post, mapped from the tile's hat; editable, with the group's emoji as default | Active |

## Entries

### D-1: Wrap the console export script in a browser extension
2026-11-16 · Decided by the user · **Active**

The match export started as `export-script.js`, pasted into the DevTools
console on the profile's Matches tab. The user asked for an extension that
runs it with one click. The script itself is kept in the repo unchanged.

### D-2: One Manifest V3 codebase for Firefox and Chrome
2026-11-16 · Decided by Claude · **Active**

`chrome.*` APIs (Firefox supports them), Manifest V3, and a `background`
entry with both `service_worker` (Chrome) and `scripts` (Firefox). Firefox
was tested first; Chrome was confirmed working by the user on 2026-11-19.

### D-3: Plain JavaScript, no build step, no dependencies
2026-11-16 · Decided by Claude · **Active**

The extension is a handful of small files; a bundler would add more than it
saves. The `extension/` folder is what is loaded and signed.

### D-4: Navigate to the Matches tab automatically
2026-11-16 · Decided by the user · **Active**

The user asked for the extension to reach the match list on its own. If
the match list is not open, the script opens the profile and the Matches
tab. How the elements are found is D-11.

### D-5: Progress box and Stop button on the page
2026-11-16 · Decided by Claude · **Active**

An export can take minutes and the popup closes, so progress is shown in a
fixed box on the game page. "Stop & download" replaces the console's
`window.__cfStop = true` and keeps what was fetched.

### D-6: Sign Firefox builds as unlisted on AMO
2026-11-16 · Decided by the user, on Claude's suggestion · **Active**

Temporary add-ons disappear when Firefox restarts. Unlisted signing gives a
permanently installable `.xpi` without a public store listing. The gecko id
is `curvestats@kodamera.se`. AMO rejects a version it has already signed.

### D-7: Keep AMO API keys in the macOS Keychain, read by sign.sh
2026-11-16 · Decided by Claude · **Active**

Entries `amo-api-key` and `amo-api-secret`. `sign.sh` reads them and passes
them to `web-ext` as environment variables, so the keys never appear in the
repo, a command line or Claude's output.

### D-8: Icon: navy square with a curve
2026-11-16 · Decided by Claude · **Superseded by D-9**

A blue curve ending in a yellow dot on Curve Fever's navy. Replaced at the
user's request.

### D-9: Icon: 🤒 🐍 📥 emoji (Apple), then 🥵 instead of 🤒
2026-11-16 · Decided by the user · **Superseded by D-17**

The user asked for a logo from the download, fever and snake emoji, then
swapped the fever face for the hot face. Rendered with Apple Color Emoji,
whose artwork is copyrighted, which mattered once the repo went public.

### D-10: Browser automation for Firefox (Playwright MCP or Selenium)
2026-11-16 · Decided by the user · **Rejected**

Claude offered a Playwright MCP server or a Selenium/geckodriver script to
test against the live game. The user declined both and prefers Claude in
Chrome, when it connects.

### D-11: Find the profile button and Matches tab by `guide-*` ids
2026-11-19 · Decided by Claude · **Active**

The first version matched the text "Matches", which also matched a profile
stats label and clicked that. The game's onboarding ids
(`#guide-topbar-profile`, `#guide-profile-matches`) are stable and
language-independent; text matching on tab buttons stays as a fallback.

### D-12: Open a configurable dashboard after an export
2026-11-19 · Decided by the user · **Active**

An "Open dashboard" checkbox in the popup. The dashboard address is a
setting on the options page, not built in, so the extension is not tied to
one group's setup.

### D-13: Import into the dashboard by feeding its file input
2026-11-19 · Decided by Claude · **Active**

The dashboard imports a file dropped on its `/import` page. Rather than
calling its API, the extension opens that page and sets the File on the
drop zone's `<input type=file>`, so the dashboard's own upload, login and
result display are reused and the dashboard needed no changes. The site
permission is requested on the options page (`optional_host_permissions`).
The JSON is still downloaded as a copy.

### D-14: Minimum Firefox 140
2026-11-19 · Decided by Claude · **Active**

AMO requires `data_collection_permissions` (declared as none), which Firefox
supports from 140.

### D-15: Local date and time in the export filename
2026-11-19 · Decided by the user · **Active**

`curvefever_matcher_YYYY-MM-DD_HHMM.json` in local time, so several sessions
a day don't get "(1)" suffixes. The date used to be UTC.

### D-16: Public repo murrayhack/curvestats, signed builds as GitHub Releases
2026-11-19 · Decided by the user · **Active**

Signed `.xpi` files are attached to releases as `curvestats-X.Y.Z.xpi`.
They are not committed. Unlisted add-ons don't update themselves; users
install each release.

### D-17: Icon from Twemoji graphics, history rewritten to drop Apple emoji
2026-11-19 · Decided by the user, on Claude's suggestion · **Active**

Supersedes D-9. Same emoji (🥵 🐍 📥) from Twemoji, CC-BY 4.0, credited in
the README. The git history was squashed into one commit and force-pushed
so the Apple renders are no longer in the repo.

### D-18: Chrome: developer-mode install only, no Chrome Web Store
2026-11-19 · Decided by the user · **Active**

Chrome users load the `extension` folder unpacked. Publishing to the Chrome
Web Store (unlisted, $5 one-time fee) was offered and turned down.

### D-19: Popup only sends messages; the background script does tab work
2026-12-10 · Decided by Claude · **Active**

The popup used to find or open the game tab and inject the export itself.
When it had to open a new tab, the browser closed the popup on focus change
and the export never started. Now the popup sends `cf-export` or
`cf-quickstart` and closes; `background.js` handles the tab.

### D-20: Quick start, phase 1: create a room
2026-12-10 · Decided by the user · **Active**

A Quick start button in the popup opens Curve Fever (or switches to its tab)
and clicks the main menu's Create room button (`#guide-create-match-button`).
That opens the game's Room settings dialog; it does not create a room by
itself. The click was verified by Claude in the user's Chrome on 2026-12-10;
the popup and background flow is **unverified** until the user has tried it.

### D-21: Quick start, phase 2: which room settings to apply, and how
2026-12-10 · **Superseded by D-23**

The room settings screen is not readable from the game's code without a
logged-in browser. Needs the user's usual steps and the settings panel's
outerHTML. Ideas so far: settings stored as a preset on the options page so
other groups can save their own, and copying the invite link to the
clipboard. Resolved the same day once Claude could read the dialog in
Chrome (D-23).

### D-22: Standard documentation set and commit conventions
2026-12-10 · Decided by the user · **Active**

AGENTS.md, CLAUDE.md, README.md, PLAN.md, DECISIONS.md and TASKS.md, per the
user's global instructions. Commits from now on have no `Co-Authored-By` or
Claude Code footer; the two earlier commits have one.

### D-23: Room preset saved from the game's own dialog, applied by Quick start
2026-12-10 · Decided by Claude · **Active**

Supersedes D-21. The Room settings dialog is a form of toggle groups with
stable ids (`#access`, `#allowSpectators`, `#gamemode`, `#gamemodeVersion`,
`#ranked`, `#powers`, `#extrapower`, `#pickups`, `#turrets`, `#fieldSize`,
`#target`, `#scoring`, `#modifiers`) plus `#name`. Rather than an options
form that mirrors the game's settings, the user sets the dialog up once and
clicks "Save from open dialog" in the popup; the extension stores each
group's selected label in dialog order. Quick start opens the dialog, shows
the advanced settings, clicks the stored labels in order (Gamemode before its
variant) and stops with a message if a stored option no longer exists. The
rank boundary slider and the contents of Custom powers, pickups and
modifiers are not captured. Applying a preset was verified by Claude in the
user's Chrome on 2026-12-10 without creating a room, and the whole flow was
confirmed by the user the same day.

### D-24: Never store the room password
2026-12-10 · Decided by Claude · **Superseded by D-26**

Choosing Private (and probably Protected) adds an optional `#password`
field. The preset only records whether a password was set. If so, Quick
start applies the settings, focuses the password field and leaves Create
room to the user.

### D-25: Quick start creates the room straight away, with an opt-out
2026-12-10 · Decided by Claude · **Active**

"Quick start" should start, so with a saved preset it clicks the dialog's
Create room button. A "Create room immediately" checkbox in the popup turns
that off for anyone who wants to review the settings first. Without a preset,
Quick start only opens the dialog.

### D-26: Random room password on every Quick start
2026-12-10 · Decided by the user · **Active**

Supersedes D-24. The group always joins by invite link, so whenever the
Room settings dialog shows a password field (Private, Protected), Quick
start fills in a fresh random 12-character password from
`crypto.getRandomValues`. Nobody needs to know it, and it is still never
stored.

### D-27: Custom modifier values are part of the preset
2026-12-10 · Decided by the user · **Active**

When Modifiers is Custom, the preset also stores the seven slider values
(`#COOLDOWN`, `#ATTACK`, `#GAPS`, `#SPEED`, `#ROTATION`, `#RADIUS`,
`#GAP_POINTS`; range inputs in a side panel that exists only while open).
Saving reopens the panel if it was closed; Quick start sets the values
through the native value setter so React sees them. Custom powers (a grid
of icon toggles) and custom pickups are not captured yet. Verified by
Claude in the user's Chrome on 2026-12-10.

### D-28: Copy the room's invite link when the room is created
2026-12-10 · Decided by the user · **Active**

After Quick start, the extension waits up to five minutes for the room (so
it also works when the user clicks Create room), reads the link from the
game's hidden `.groupInviteLinkInput` (`https://curvefever.pro/invite/<id>`;
the id belongs to the account, so the link takes friends to whatever room
the host is in) and copies it. Adds the `clipboardWrite` permission, which
browsers grant without a prompt. Copying without a click can be refused,
and `navigator.clipboard.writeText` was seen to hang rather than fail, so it
is raced against a 1.5 s timeout, then `execCommand('copy')` is tried, and
if both fail the notice shows a "Copy invite link" button. The button was
verified in the user's Chrome. The automatic copy with the extension's
permission was confirmed by the user in Firefox and Chrome on 2026-12-10.

### D-29: Custom powers and pickups are part of the preset, stored as the switched-off icons
2026-12-11 · Decided by Claude (the feature was the user's request) · **Active**

When Powers or Pickups is Custom, the game opens a side panel
(`#customization-powers`, `#customization-pickups`; one open at a time,
choices kept when switching) with icon groups (Powers, Shots, Bombs,
Fevers, Special; Self, Others, All). Each icon is `.whitelisted` or
`.blacklisted`, toggled by a click. The preset stores, per panel, only the
blacklisted icons, so icons the game adds later are on by default. An icon
is named `<group>/<image file>` with the build hash and extension removed
(`Shots/PWR_ZAP`): the images have no alt text or title, and pickups repeat
across groups. Quick start clicks every icon whose state differs, and stops
with a notice if a saved icon no longer exists. Reading and applying were
verified by Claude in the user's Chrome on 2026-12-11 (no room created).

### D-30: Post the last session's six stat tiles to Slack after the dashboard import
2026-12-15 · Requested by the user; details decided by Claude · **Active**

After the export has been handed to the dashboard's drop zone, and when "Post
session to Slack" is ticked, the background script opens
`<dashboard>/?period=session` in a background tab and reads the six tiles at
the top (`.tiles > .tile`, each `.k` label, `.v` value, `.d` detail; only the
first `.tiles`, because player details further down reuse the class). The
dashboard needs 10–15 s to update after an import, so the tab is reloaded
every 5 s, for up to about 90 s, until the session's end time in the
Standings title ("Tue 15 Dec 2026 · 10:07–10:22") reaches the newest
exported match; if it never does, nothing is posted. The message (Block Kit:
a linked title, one field per tile) goes to a Slack incoming webhook. Its URL
is an option, stored only in `chrome.storage.local` and never in the repo,
and must be on `hooks.slack.com`; saving it requests that host permission.
The last posted stats are remembered so that an export with no new matches
doesn't post the same numbers twice.

Rejected: reading the dashboard's `/api/stats`. The user asked for the
tiles as the dashboard shows them, and the dashboard's code is not in this
repo, so its API could change without notice; the tiles are what people
see. Reading the tiles and the freshness check were tested on the live page
on 2026-12-15; nothing was posted to Slack (no webhook given). Confirmed end
to end by the user in Firefox on 2026-12-15.

### D-31: Player emoji in the Slack post, mapped from the tile's hat; editable, with the group's emoji as default
2026-12-15 · Requested by the user; details decided by Claude · **Active**

The user uploaded the six player hats as Slack emoji (`:cf-tower:`,
`:cf-hat:`, `:cf-fist:`, `:cf-unicorn:`, `:cf-troll:`, `:cf-sword:`; see
TASKS.md). Each dashboard tile about a player shows that player's hat as a
`.backdrop` with `--hat: url(…/hats/<key>.png)`, so the post reads the hat
key per tile instead of matching player names, which keeps working when a
player changes hat or name. The emoji goes in front of the player's name:
the tile's value when that is the name, otherwise its detail line.

The hat → emoji mapping is an option (one `<hat key> :emoji:` per line).
Its default is this group's six emoji, defined once in `background.js`
(`DEFAULT_HAT_EMOJI`); the options page asks the background script for it.
The setting is stored only when it differs from the default, so default
changes reach users who never edited it. Keeps D-12's aim: another group
can enter its own emoji, and hats without an emoji get none. Tested on
the live dashboard (hat keys per tile) and locally (message text);
Confirmed in Slack by the user on 2026-12-16.

Layout changed on 2026-12-16 at the user's request: a numeric tile is one
line ("*Matches:* 4") with the detail below. Detail parts that only say it
is one session ("1 session", "1 of 1 session") or repeat its date ("16 Dec")
are left out; the session's date and time are in the linked title.

Later on 2026-12-16, also at the user's request: every field puts the
figure on the label's line and the player, with emoji, on the line below
("*Most wins:* 2 of 4 matches" / ":cf-unicorn: johnzzon"; likewise Top
rated with its rating). The "Most session wins" tile is left out of the
post: within one session it only names the session's winner.
Confirmed by the user in Slack; released as 1.3.1 on 2026-12-16.

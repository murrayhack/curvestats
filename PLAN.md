# curvestats — plan

Goal: make it a one-click job for a group of Curve Fever Pro players to get
their match results into their leaderboard dashboard, and to start a game
together, in Firefox and Chrome, without tying the extension to one group's
setup.

Export, dashboard import and distribution are done; Quick start is in
progress (see Phases). This file is the plan and the design log. Decisions
are recorded with their reasons and dated, and marked **unverified** until
they have been confirmed. [DECISIONS.md](DECISIONS.md) is the register of
every decision and what superseded it; [TASKS.md](TASKS.md) logs completed
work.

## Reading the game (2026-11-16)

Curve Fever has no API for match history, so the extension drives the web
page like a person would: open the profile's Matches tab, scroll the list
until the oldest row is older than the cut-off, then open each match's popup
and read players, scores, powers, duration and the match id. It is slow
(a few seconds per match) and depends on the game's markup, but needs no
credentials and reads only what the player can see.

Element lookup prefers the onboarding ids the game puts on its main
controls (`guide-topbar-profile`, `guide-profile-matches`,
`guide-create-match-button`, …). They are language-independent and have
been stable; text and class matching broke once (D-11).

## Dashboard import (2026-11-19)

The dashboard (a Laravel + Vue app; its code is not in this repo) imports a
JSON file dropped on `/import`, uploading it to `POST /api/imports` with the
user's session cookie. Options were calling that API from the extension
(cross-origin, needs the session and XSRF token) or using the page's own
drop zone. The extension does the latter: it opens `/import` and sets the
File on the hidden file input, so login, upload, error and result display
all stay the dashboard's. The dashboard URL is a setting, so any group
running the same dashboard can use the extension (D-12, D-13). Confirmed
working by the user, 2026-11-19.

## Session stats to Slack (2026-12-15)

After the import, the extension can post the last session's six stat tiles
from the dashboard to a Slack channel through an incoming webhook (D-30). It
reads the rendered tiles rather than the dashboard's API, and waits for the
dashboard to catch up with the import (10–15 s) by comparing the session's
end time with the newest exported match. Confirmed by the user in Firefox,
2026-12-15. Later the same day each player's emoji was added, looked
up by the hat the dashboard shows on the tile (D-31; 1.3.1, **unverified**
in Slack).

## Distribution (2026-11-19)

Firefox: unlisted signing on AMO, signed `.xpi` attached to GitHub Releases.
Unlisted add-ons don't auto-update; an `update_url` pointing at an
`updates.json` in the repo would add that if it is ever wanted. Chrome:
developer-mode install from the source zip; no Web Store (D-18).

## Quick start (2026-12-10)

Phase 1 clicks Create room from the main menu, which opens the game's Room
settings dialog. Claude read the dialog in the user's Chrome on 2026-12-10:
a name field, thirteen toggle groups with stable ids (seven of them behind
"Show advanced settings"), a rank-boundary slider and a Create room submit
button. Private access adds an optional password field.

Phase 2 saves the dialog as a preset instead of rebuilding the game's
settings in the options page (D-23): whatever the game adds later is
captured automatically, and each group saves its own. Quick start applies
it and creates the room (D-25), except when the preset used a password,
which is never stored (D-24). Closing the dialog without creating keeps
nothing: the game resets name and settings when it reopens.

Later the same day (D-26, D-27, D-28): the group always joins by invite link,
so Quick start fills a random password whenever there is a password field.
Custom modifiers are seven range inputs in a side panel and are now part of
the preset. Once the room exists, its invite link (from the game's hidden
`.groupInviteLinkInput`) is copied to the clipboard, with a "Copy invite
link" button as the fallback when the browser refuses a copy without a
click.

On 2026-12-11 custom powers and pickups joined the preset (D-29): both are
icon grids in side panels, and the preset stores which icons are switched
off.

Building it showed that the popup closes when the browser switches tab,
which also broke exports started from a non-game tab when no game tab was
open. Tab handling moved to the background script for both (D-19).

## Phases

1. **Export extension.** Popup with days back and max matches, automatic
   navigation, progress box, JSON download. Firefox, signed. Done
   2026-11-16; navigation fixed and confirmed by the user 2026-11-19.
2. **Dashboard import.** Configurable dashboard URL, automatic import,
   date and time in filenames. Done and confirmed by the user 2026-11-19.
3. **Distribution.** Public repo, README, Twemoji icon, release 1.0.6, Chrome
   via developer mode. Done 2026-11-19; Chrome confirmed by the user.
4. **Quick start, create room.** Written 2026-12-10 (1.1.0), together with
   moving tab handling to the background script. The Create room click was
   verified in the user's Chrome. **Unverified**: the popup → background flow,
   and exporting when no game tab is open.
5. **Quick start, room settings.** Save the dialog as a preset, apply it,
   create the room. Written 2026-12-10 (1.1.0). Reading and applying were
   verified in the user's Chrome (no room created). Confirmed working by the
   user in Chrome on 2026-12-10 (save, Quick start, room created).
6. **Quick start, modifiers, password, link.** Custom modifier values, random
   password, invite link to the clipboard. Written 2026-12-10 (1.2.0); tested
   in the page in the user's Chrome. Automatic link copy confirmed by the
   user in Firefox and Chrome, 2026-12-10 (released as 1.2.0).
7. **Quick start, custom powers and pickups.** Written 2026-12-11 (1.3.0);
   reading and applying tested in the page in the user's Chrome.
   **Unverified** through the popup.
8. **Session stats to Slack.** Written 2026-12-15 (1.3.0); reading the
   dashboard tested on the live page. Confirmed working by the user in
   Firefox on 2026-12-15; signed as 1.3.0.

## Open questions

- Is a password required for Protected rooms? Not tested; Quick start fills
  one anyway.
- Should Quick start also work when already in a room, or only from the
  main menu?

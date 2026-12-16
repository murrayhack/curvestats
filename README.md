# Curve Fever Stats Export

A Firefox and Chrome extension that exports your match results from [Curve Fever Pro](https://curvefever.pro) to a JSON file, and can import that file into a Curve Fever leaderboard dashboard right away.

Curve Fever has no API for match history, so the extension does what you would do by hand: it opens your profile's **Matches** tab, scrolls back as far as you ask, opens each match and reads the final scores, players and powers.

## Status

- Done: export, automatic dashboard import, **Quick start** (creates a room with your saved settings and copies the invite link), Firefox (signed) and Chrome (developer mode). Latest release 1.3.1.
- New in 1.3: custom powers and pickups saved with the room settings; session stats posted to Slack with each player's emoji.

[TASKS.md](TASKS.md) logs what's been done and what's next.

## Features

- One-click export from the toolbar. Opens curvefever.pro if needed and navigates to your match list.
- Choose how many days back to export, and optionally a maximum number of matches.
- Progress box on the page, with a **Stop & download** button that keeps what has been fetched so far.
- Downloads `curvefever_matcher_YYYY-MM-DD_HHMM.json` (local time, so several sessions a day don't collide).
- **Open dashboard**: after the export, opens your dashboard's import page and imports the file automatically. The dashboard address is a setting, so anyone running the same dashboard can use it.
- **Post session to Slack**: after the import, posts the last session's six stat tiles from the dashboard to a Slack channel.
- **Quick start**: opens Curve Fever (or switches to its tab), creates a room with your saved room settings and copies the invite link.

## Install (Firefox)

**Signed build (recommended):** requires Firefox 140 or later.
1. Download the latest `.xpi` from [Releases](https://github.com/murrayhack/curvestats/releases/latest).
2. In Firefox, open `about:addons` → gear icon → **Install Add-on From File…** and pick the file. (Dragging the file into a Firefox window works too. Clicking the link on GitHub only downloads it.)

The extension doesn't update itself – install a newer release the same way; settings are kept.

**From source (temporary, for development):**
1. Open `about:debugging` → **This Firefox** → **Load Temporary Add-on…**
2. Pick `extension/manifest.json`.

Temporary add-ons are removed when Firefox restarts. After changing code, press **Reload** on the extension in `about:debugging` and reload the curvefever.pro tab.

## Install (Chrome)

The extension isn't on the Chrome Web Store; install it in developer mode:
1. Download the source – **Code → Download ZIP** on GitHub, or the *Source code (zip)* of the latest [release](https://github.com/murrayhack/curvestats/releases/latest) – and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `extension` folder.

Chrome lists two harmless warnings about `browser_specific_settings` and `background.scripts` – those keys are for Firefox. Keep the folder where it is: Chrome loads the extension from it every time it starts. To update, replace the folder's contents with a newer version and press the reload button on the extension in `chrome://extensions`, then reload any open curvefever.pro tab.

## Usage

1. Log in to [curvefever.pro](https://curvefever.pro).
2. Click the extension icon, set **Days back** (and **Max matches** if you want a cap).
3. Click **Export**. Follow progress in the box at the top right of the page.

Exports are slow by nature: each match is opened one at a time, so a few seconds per match.

### Dashboard import

1. Open the extension's settings (popup → **Set dashboard URL**, or the extension's *Options* / *Preferences* in the browser's extension settings).
2. Enter the dashboard's address, e.g. `https://curvefever.example.com`, and click **Save**. The browser asks for permission to access that site – this is needed to hand the file to the dashboard.
3. Tick **Open dashboard** in the popup. After an export, `<dashboard>/import` opens and the file is dropped onto its import zone. If you are logged out, log in and the import continues.

The JSON file is always downloaded as well, so you keep a copy.

### Post session stats to Slack

1. In Slack, create an [incoming webhook](https://api.slack.com/messaging/webhooks) for your channel and copy its URL (`https://hooks.slack.com/…`).
2. Paste it under **Slack webhook URL** in the extension's settings and click **Save**. The browser asks for permission to access hooks.slack.com. The URL is stored only in your browser.
3. Tick **Open dashboard** and **Post session to Slack** in the popup, then export.

After the import, the dashboard's last session opens in a background tab. The dashboard takes 10–15 seconds to update, so the extension reloads it until the session includes the new matches, then posts the six tiles at the top (matches, top rated, most wins and so on) with a link to the session. A note on that tab says whether it was posted. If the dashboard hasn't caught up after about 90 seconds, nothing is posted. Exporting again without new matches doesn't post the same stats twice.

Each box about a player shows the player's emoji, chosen by the player's hat on the dashboard. Upload the hats to Slack as custom emoji and list them under **Slack emoji per hat** in the settings, one per line: the hat's image name on the dashboard and the emoji, e.g. `chess-tower :cf-tower:`. The default list matches the emoji the kodamera group uses.

### Quick start

Save your usual room settings once:
1. In Curve Fever, click **Create room** and set up the Room settings dialog the way your group plays (advanced settings included).
2. Open the extension popup and click **Save from open dialog**. The popup shows a summary, e.g. *Private · Classic FFA · Unranked · map XL*.

Then click **Quick start** whenever you play. Curve Fever opens (or its tab comes to the front), the Room settings dialog opens, your settings are applied and the room is created. Untick **Create room immediately** to review the settings first. Without saved settings, Quick start just opens the dialog. Go back to the main menu first if you're in a room or another menu.

When the room is created, its invite link is copied to the clipboard – paste it in your group chat. If the browser doesn't allow copying, a **Copy invite link** button appears on the page instead. This also works when you click Create room yourself.

Private and Protected rooms get a new random password every time. Nobody needs to know it: everyone joins with the invite link. Passwords are never saved.

Custom modifiers are saved with their slider values, and custom powers and pickups with which icons are switched off. The rank boundary isn't saved yet.

## Output format

```jsonc
{
  "matches": [
    {
      "id": "…",                         // Curve Fever's match id, used to recognise duplicates
      "datetime": "2026-11-19T21:34:00+01:00",
      "duration_seconds": 251,
      "players": [
        { "position": 1, "player": "Name", "score": 42, "powers": ["ZAP", "BURST", "SHOT_SINGLE"] }
      ]
    }
  ]
}
```

## Console script

[`export-script.js`](export-script.js) is the original stand-alone version (comments in Swedish). Open your profile's **Matches** tab, paste it into the DevTools console and press Enter. Settings are at the top of the script; stop early with `window.__cfStop = true`.

## Project layout

```
extension/
  manifest.json    Manifest V3, written to work in both Firefox and Chrome
  popup.*          Toolbar popup: export options, Quick start
  options.*        Settings page: dashboard URL (+ site permission request)
  export.js        Injected into curvefever.pro: navigation, scraping, download
  background.js    Opens/switches tabs and injects scripts: export, Quick start, dashboard import
  icons/           PNG icons, rendered from icons/icon.html (Twemoji graphics)
export-script.js   Original console script
sign.sh            Signs the Firefox extension via addons.mozilla.org
```

[AGENTS.md](AGENTS.md) explains the layering rules, [PLAN.md](PLAN.md) the design, and [DECISIONS.md](DECISIONS.md) records every decision, including the ones later overruled.

## Signing a release (Firefox)

Firefox only installs signed add-ons permanently. This repo signs them as **unlisted** (self-distributed) on addons.mozilla.org.

1. Create API credentials at <https://addons.mozilla.org/developers/addon/api/key/> and store them in the macOS Keychain:
   ```sh
   security add-generic-password -a "$USER" -s amo-api-key -w      # JWT issuer
   security add-generic-password -a "$USER" -s amo-api-secret -w   # JWT secret
   ```
2. Bump `"version"` in `extension/manifest.json` (AMO rejects a version it has already signed).
3. Run `./sign.sh`. The signed `.xpi` ends up in `extension/web-ext-artifacts/`.
4. Copy the signed file to `curvestats-X.Y.Z.xpi` and publish it: `gh release create vX.Y.Z curvestats-X.Y.Z.xpi --title "X.Y.Z" --notes "…"`.

If you fork this, change `browser_specific_settings.gecko.id` in the manifest to an id of your own – AMO ties the id to the account that first signed it.

## Credits

The icon is made from [Twemoji](https://github.com/jdecked/twemoji) graphics (🥵 🐍 📥), © Twitter, Inc and other contributors, licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Disclaimer

Not affiliated with Curve Fever Pro. The extension reads the game's web page, so it may break when the site changes – the selectors live in `extension/export.js`.

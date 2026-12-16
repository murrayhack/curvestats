// Does the work the popup asks for. The popup can't do it itself: the browser closes the
// popup as soon as another tab gets focus, which stops its script mid-way.
const CF_ORIGIN = 'https://curvefever.pro';

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;
  if (msg?.type === 'cf-export') {
    withCurveFeverTab(tabId => injectExport(tabId, msg.opts));
  } else if (msg?.type === 'cf-quickstart') {
    chrome.storage.local.get({ roomPreset: null, autoCreate: true }, ({ roomPreset, autoCreate }) =>
      withCurveFeverTab(tabId => chrome.scripting.executeScript({
        target: { tabId }, func: quickStart, args: [roomPreset, autoCreate],
      })));
  } else if (msg?.type === 'cf-save-preset') {
    saveRoomPreset().then(sendResponse);
    return true;   // keeps sendResponse valid until the promise settles
  } else if (msg?.type === 'cf-default-hat-emoji') {
    sendResponse(DEFAULT_HAT_EMOJI);
  } else if (msg?.type === 'cf-export-done') {
    importOnDashboard(msg.filename, msg.json);
  }
});

// Reads the Room settings dialog in the active Curve Fever tab and stores it as the preset.
async function saveRoomPreset() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true, url: CF_ORIGIN + '/*' });
  if (!tab) return { error: 'Open Curve Fever in this tab first.' };
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readRoomSettings });
    if (result.error) return result;
    await chrome.storage.local.set({ roomPreset: result });
    return result;
  } catch (err) {
    return { error: String(err.message || err) };
  }
}

// Runs `fn` on the active Curve Fever tab, else another open one, else a new one.
async function withCurveFeverTab(fn) {
  try {
    const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true, url: CF_ORIGIN + '/*' });
    const [open] = active ? [active] : await chrome.tabs.query({ url: CF_ORIGIN + '/*' });
    let tab = open;
    if (tab) {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
    } else {
      tab = await chrome.tabs.create({ url: CF_ORIGIN + '/' });
    }
    await waitForLoad(tab.id, CF_ORIGIN);
    await fn(tab.id);
  } catch (err) {
    console.warn('[cf-export] could not run on Curve Fever:', err);
  }
}

async function injectExport(tabId, opts) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['export.js'] });
  await chrome.scripting.executeScript({ target: { tabId }, func: o => { window.__cfRun(o); }, args: [opts] });
}

// Opens the configured dashboard's import page and hands it the file, as if it had been
// dropped on the drop zone.
// With "Post session to Slack", it then posts the session's stats once the dashboard has
// caught up.
function importOnDashboard(filename, json) {
  chrome.storage.local.get({ dashboardUrl: '', postToSlack: false, slackWebhook: '', hatEmoji: DEFAULT_HAT_EMOJI }, async s => {
    if (!s.dashboardUrl) return;
    const { origin } = new URL(s.dashboardUrl);
    try {
      const tab = await chrome.tabs.create({ url: origin + '/import' });
      await waitForLoad(tab.id, origin);
      const [{ result: handed }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',   // run as page code, so the dashboard can read the File we create
        func: dropFile,
        args: [filename, json],
      });
      if (handed && s.postToSlack && s.slackWebhook) await postSessionToSlack(origin, s.slackWebhook, json, s.hatEmoji);
    } catch (err) {
      console.warn('[cf-export] could not import on dashboard:', err);
    }
  });
}

// Waits until the dashboard's last session includes the newest exported match (the
// dashboard takes 10–15 s to update after an import), then posts its six stat tiles to the
// Slack webhook. Runs in a background tab that is left open on the session.
async function postSessionToSlack(origin, webhook, json, hatEmoji) {
  const newest = JSON.parse(json).matches.map(m => Date.parse(m.datetime)).filter(Boolean).sort((a, b) => b - a)[0];
  if (!newest) return;   // nothing exported, so there is no new session to report
  const tab = await chrome.tabs.create({ url: origin + '/?period=session', active: false });
  let stats = null;
  // About 90 s in all: reload every 5 s, well past the dashboard's usual 10–15 s.
  for (let attempt = 0; attempt < 18 && !stats?.fresh; attempt++) {
    if (attempt) {
      await new Promise(r => setTimeout(r, 5000));
      await chrome.tabs.reload(tab.id);
    }
    await waitForLoad(tab.id, origin);
    [{ result: stats }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readSessionStats, args: [newest] });
  }
  const tell = text => chrome.scripting.executeScript({ target: { tabId: tab.id }, func: pageNotice, args: [text] });
  if (!stats?.fresh) {
    await tell('Not posted to Slack: the last session on the dashboard does not include the new matches yet. ' + (stats?.error || ''));
    return;
  }
  // Exporting twice without new matches would post the same numbers again.
  const key = JSON.stringify([stats.title, stats.tiles]);
  const { lastSlackPost } = await chrome.storage.local.get({ lastSlackPost: '' });
  if (key === lastSlackPost) {
    await tell('Not posted to Slack: these session stats were already posted.');
    return;
  }
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(slackMessage(stats, parseHatEmoji(hatEmoji))),
  }).catch(err => ({ ok: false, statusText: String(err) }));
  if (!res.ok) {
    await tell(`Posting to Slack failed: ${res.status || ''} ${res.statusText || ''}`.trim());
    return;
  }
  await chrome.storage.local.set({ lastSlackPost: key });
  await tell('Session stats posted to Slack.');
}

// The dashboard gives each player a hat (an icon); in Slack each hat is shown as a custom
// emoji. One "<hat key> <emoji>" pair per line; the key is the hat image's file name
// (/hats/chess-tower.png → chess-tower). The default is the emoji the kodamera group
// uploaded; the options page lets other groups change it.
const DEFAULT_HAT_EMOJI = `chess-tower :cf-tower:
top-hat :cf-hat:
the-fist :cf-fist:
unicorn :cf-unicorn:
u-mad-bro :cf-troll:
sword :cf-sword:`;

const parseHatEmoji = text => Object.fromEntries(text.split('\n')
  .map(line => line.trim().split(/\s+/))
  .filter(([key, emoji]) => key && /^:[\w+-]+:$/.test(emoji || '')));

// Slack Block Kit: a header line linking to the session, then one field per tile. Each
// field puts the figure on the label's line and the player, with their emoji, below it:
// "Matches: 4", "Top rated: 1,023 rating / Major cat", "Longest win streak: 2 / johnzzon".
function slackMessage({ title, url, tiles }, emojiByHat = {}) {
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const withEmoji = (text, t) => (emojiByHat[t.hat] ? `${emojiByHat[t.hat]} ` : '') + esc(text);
  const field = t => {
    // A post is always about one session, so parts that say so ("1 session", "1 of 1
    // session") or repeat its date ("16 Dec") add nothing. Details join parts with " · ".
    const detail = t.detail.split(' · ')
      .filter(part => !/^1 (of 1 )?sessions?$/.test(part) && !/^\d{1,2} [A-Z][a-z]{2}$/.test(part))
      .join(' · ');
    if (/^[\d.,\s%]+$/.test(t.value)) {
      // The value is the figure; the detail is the player (or, for Matches, more figures).
      return `*${esc(t.label)}:* ${esc(t.value)}` +
        (detail ? `\n${emojiByHat[t.hat] ? withEmoji(detail, t) : `_${esc(detail)}_`}` : '');
    }
    // The value is the player; the detail is the figure.
    return (detail ? `*${esc(t.label)}:* ${esc(detail)}` : `*${esc(t.label)}*`) + `\n${withEmoji(t.value, t)}`;
  };
  // Within one session, "Most session wins" is just the session's winner, the same as most
  // wins in nearly every case; the user asked to leave it out.
  const shown = tiles.filter(t => !/^most session wins$/i.test(t.label));
  return {
    text: `Curve Fever – ${title}`,   // shown in notifications
    blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*<${url}|Curve Fever – ${esc(title)}>*` } },
      {
        type: 'section',
        fields: shown.slice(0, 10).map(t => ({ type: 'mrkdwn', text: field(t) })),   // Slack allows at most 10 fields
      },
    ],
  };
}

// Runs in the dashboard's session page. Waits for the stat tiles (the page renders them
// after its API calls) and reads them. `fresh` says whether the session shown reaches
// `newest` (ms), the newest exported match, judged by the end time in the Standings
// title, e.g. "Standings – Tue 15 Dec 2026 · 10:07–10:22".
async function readSessionStats(newest) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let title = null;
  for (const t0 = Date.now(); Date.now() - t0 < 15e3 && !title; await sleep(300)) {
    if (document.querySelector('.tiles .tile .v')) {
      title = [...document.querySelectorAll('h2, h3')].map(h => h.textContent.trim()).find(t => /^Standings/.test(t));
    }
  }
  if (!title) return { error: 'Could not find the stat tiles or the Standings title on the dashboard.' };
  // The first grid is the period's six tiles; player details further down reuse .tiles.
  const tiles = [...document.querySelector('.tiles').querySelectorAll(':scope > .tile')].map(tile => ({
    label: tile.querySelector('.k')?.textContent.trim() || '',
    value: tile.querySelector('.v')?.textContent.trim() || '',
    detail: tile.querySelector('.d')?.textContent.trim() || '',
    // A tile about a player shows the player's hat behind it, as a CSS mask image
    // (--hat: url(…/hats/chess-tower.png)); the file name is the hat's key.
    hat: (tile.querySelector('.backdrop')?.style.getPropertyValue('--hat').match(/([\w-]+)\.\w+['")\s]*$/) || [])[1] || '',
  }));
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const m = title.match(/(\d{1,2}) (\w{3})\w* (\d{4}) · (\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  let fresh = false;
  if (m && months.includes(m[2].toLowerCase())) {
    const day = new Date(+m[3], months.indexOf(m[2].toLowerCase()), +m[1]);
    const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), +m[6], +m[7]);
    if (+m[6] * 60 + +m[7] < +m[4] * 60 + +m[5]) end.setDate(end.getDate() + 1);   // past midnight
    // The export has minute precision and the title shows minutes too.
    fresh = end.getTime() >= newest - 60e3;
  }
  return {
    fresh,
    title: title.replace(/^Standings\s*[–-]\s*/, ''),
    url: location.href,
    tiles,
    error: m ? '' : 'Could not read the session time from: ' + title,
  };
}

// Runs in any page: a short message in the corner.
function pageNotice(text) {
  const box = document.createElement('div');
  box.textContent = '[Curve Fever export] ' + text;
  box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#112d45;color:#fff;' +
    'font:13px system-ui,sans-serif;padding:10px 12px;border-radius:8px;box-shadow:0 4px 16px #0008;max-width:360px';
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 15e3);
}

// Resolves once the tab has finished loading a page on `origin`. Firefox first reports a
// finished about:blank in new tabs, so the URL has to be checked too.
const waitForLoad = (tabId, origin) => new Promise(resolve => {
  const loaded = tab => tab.status === 'complete' && tab.url?.startsWith(origin);
  const listener = (id, info, tab) => {
    if (id === tabId && loaded(tab)) {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }
  };
  chrome.tabs.onUpdated.addListener(listener);
  chrome.tabs.get(tabId, tab => loaded(tab) && listener(tabId, {}, tab));
});

// Runs in the Curve Fever page. Reads every option in the open Room settings dialog, in
// the dialog's own order (Gamemode comes before the variant that depends on it), plus the
// slider values when Modifiers is set to Custom and the switched-off icons when Powers or
// Pickups is set to Custom.
async function readRoomSettings() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const form = document.querySelector('.create-match-content form');
  if (!form) return { error: 'Open the Room settings dialog (Create room) first.' };
  // The advanced settings are only in the DOM once shown; #powers is one of them.
  if (!form.querySelector('#powers')) {
    document.querySelector('.popup-container .advanced-button')?.click();
    await sleep(500);
  }
  const settings = [...form.querySelectorAll('.toggle-buttons[id]')]
    .map(group => [group.id, group.querySelector(':scope > button.selected')?.textContent.trim()])
    .filter(([, label]) => label);

  // The modifier sliders live in a side panel that only exists while it is open.
  let modifiers = null;
  const custom = form.querySelector('#modifiers > button.selected');
  if (custom && /custom/i.test(custom.textContent)) {
    if (!document.querySelector('.popup-container #COOLDOWN')) {
      custom.click();
      await sleep(500);
    }
    const sliders = [...document.querySelectorAll('.popup-container .c-slider input[type="range"][id]')];
    if (!sliders.length) return { error: 'Could not read the custom modifiers. Open them (Modifiers → Custom) and try again.' };
    modifiers = Object.fromEntries(sliders.map(i => [i.id, i.value]));
  }

  // Custom powers and pickups are icon grids in a side panel (#customization-<group>), one
  // panel open at a time. Each icon is whitelisted or blacklisted; only the blacklisted ones
  // are stored, so icons the game adds later stay switched on. Icons are named by their
  // image file without the build hash, prefixed with their group, since pickups repeat
  // across groups (Self, Others, All).
  const iconKeys = panel => [...panel.querySelectorAll('.customization-group')].flatMap(group => {
    const name = [...group.querySelector('.customization-group-name').childNodes]
      .filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();
    return [...group.querySelectorAll('.customization-group-elements > *')].map(icon => {
      const file = (icon.querySelector('img')?.getAttribute('src') || '').split('/').pop().split('?')[0];
      return [`${name}/${file.replace(/\.\w+$/, '').replace(/-[\w-]{8}$/, '')}`, icon];
    });
  });
  const disabled = {};
  for (const id of ['powers', 'pickups']) {
    const custom = form.querySelector(`#${id} > button.selected`);
    if (!custom || !/custom/i.test(custom.textContent)) continue;
    if (!document.querySelector(`#customization-${id}`)) {
      custom.click();   // opens this group's panel (and closes any other)
      await sleep(500);
    }
    const panel = document.querySelector(`#customization-${id}`);
    if (!panel) return { error: `Could not read the custom ${id}. Open them (${id} → Custom) and try again.` };
    disabled[id] = iconKeys(panel).filter(([, icon]) => icon.classList.contains('blacklisted')).map(([key]) => key);
  }
  // No password is stored: Quick start generates a random one (the group joins by link).
  return { name: form.querySelector('#name')?.value || '', settings, modifiers, disabled };
}

// Runs in the Curve Fever page. Clicks Create room on the main menu, applies the saved
// preset to the Room settings dialog and, with autoCreate, creates the room. Once the room
// exists, its invite link is copied to the clipboard. The game UI appears a while after the
// page has loaded, hence the polling.
async function quickStart(preset, autoCreate) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const waitFor = async (fn, timeout) => {
    for (const t0 = Date.now(); Date.now() - t0 < timeout; await sleep(300)) {
      const v = fn();
      if (v) return v;
    }
    return null;
  };
  const notice = (text, ms = 8000) => {
    const box = document.createElement('div');
    box.textContent = text;
    box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#112d45;color:#fff;' +
      'font:13px system-ui,sans-serif;padding:10px 12px;border-radius:8px;box-shadow:0 4px 16px #0008;max-width:320px';
    document.body.appendChild(box);
    setTimeout(() => box.remove(), ms);
    return box;
  };
  // The game is a React app: set values through the native setter so React sees them.
  const setValue = (input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  // Returns whether the text reached the clipboard. writeText can hang instead of failing
  // when the browser doesn't allow it, hence the time limit before the older fallback.
  const copy = async text => {
    const ok = await Promise.race([
      navigator.clipboard.writeText(text).then(() => true, () => false),
      sleep(1500).then(() => false),
    ]);
    if (ok) return true;
    const area = Object.assign(document.createElement('textarea'), { value: text });
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  };

  const button = await waitFor(() => {
    const b = document.querySelector('#guide-create-match-button');
    return b && b.getClientRects().length ? b : null;
  }, 30e3);
  if (!button) {
    notice('Quick start: could not find "Create room". Go back to the main menu (and log in) and try again.');
    return;
  }
  button.click();

  const form = await waitFor(() => document.querySelector('.create-match-content form'), 10e3);
  if (!form) { notice('Quick start: the Room settings dialog did not open.'); return; }

  if (preset) {
    if (!form.querySelector('#powers')) {
      document.querySelector('.popup-container .advanced-button')?.click();
      await sleep(500);
    }
    if (preset.name) setValue(form.querySelector('#name'), preset.name);

    const missing = [];
    for (const [id, label] of preset.settings) {
      const option = [...form.querySelectorAll(`#${CSS.escape(id)} > button`)]
        .find(b => b.textContent.trim().toLowerCase() === label.toLowerCase());
      if (!option) { missing.push(`${id}: ${label}`); continue; }
      if (!option.classList.contains('selected')) {
        option.click();
        await sleep(150);   // later options can depend on this one (Gamemode → variant)
      }
    }
    if (preset.modifiers) {
      // Choosing Custom opens the slider panel; if Custom was already selected, reopen it.
      if (!document.querySelector('.popup-container #COOLDOWN')) {
        form.querySelector('#modifiers > button.selected')?.click();
      }
      await waitFor(() => document.querySelector('.popup-container #COOLDOWN'), 3000);
      for (const [id, value] of Object.entries(preset.modifiers)) {
        const slider = document.querySelector(`.popup-container input[type="range"]#${CSS.escape(id)}`);
        if (slider) setValue(slider, value);
        else missing.push(`modifier ${id}`);
      }
    }
    // Same naming as readRoomSettings; the two functions are serialised separately, so it
    // can't be shared.
    const iconKeys = panel => [...panel.querySelectorAll('.customization-group')].flatMap(group => {
      const name = [...group.querySelector('.customization-group-name').childNodes]
        .filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();
      return [...group.querySelectorAll('.customization-group-elements > *')].map(icon => {
        const file = (icon.querySelector('img')?.getAttribute('src') || '').split('/').pop().split('?')[0];
        return [`${name}/${file.replace(/\.\w+$/, '').replace(/-[\w-]{8}$/, '')}`, icon];
      });
    });
    for (const [id, off] of Object.entries(preset.disabled || {})) {
      if (!document.querySelector(`#customization-${id}`)) form.querySelector(`#${id} > button.selected`)?.click();
      const panel = await waitFor(() => document.querySelector(`#customization-${id}`), 3000);
      if (!panel) { missing.push(`custom ${id}`); continue; }
      const icons = iconKeys(panel);
      for (const [key, icon] of icons) {
        if (off.includes(key) !== icon.classList.contains('blacklisted')) icon.click();
      }
      missing.push(...off.filter(key => !icons.some(([k]) => k === key)).map(key => `${id} ${key}`));
    }
    if (missing.length) {
      notice(`Quick start: some saved settings no longer exist (${missing.join(', ')}). Check the dialog and save the preset again.`);
      return;   // don't create a room with settings the user didn't choose
    }

    // Private and Protected rooms show a password field. The group joins by invite link,
    // so a fresh random password keeps strangers out without anyone having to know it.
    const password = form.querySelector('#password');
    if (password) {
      const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
      setValue(password, Array.from(crypto.getRandomValues(new Uint8Array(12)), b => chars[b % chars.length]).join(''));
    }

    if (autoCreate) {
      await sleep(200);
      [...form.querySelectorAll('button[type="submit"]')].find(b => /create room/i.test(b.textContent))?.click();
    }
  }

  // Whether the room was created here or by the user, copy its invite link once it exists.
  const link = await waitFor(() => document.querySelector('.groupInviteLinkInput')?.value, 5 * 60e3);
  if (!link) return;
  if (await copy(link)) {
    notice('Room created – invite link copied to the clipboard.');
    return;
  }
  // Copying without a click was refused; a click on this button always counts as one.
  const box = notice('Room created. ', 60e3);
  const copyButton = Object.assign(document.createElement('button'), { textContent: 'Copy invite link' });
  copyButton.style.cssText = 'margin-left:6px;cursor:pointer';
  copyButton.onclick = async () => {
    copyButton.textContent = (await copy(link)) ? 'Copied!' : link;
  };
  box.append(copyButton);
}

// Runs in the dashboard page. Waits for the import drop zone (the user may have to log in
// first, which the dashboard handles without a page reload) and feeds it the file.
// Resolves to whether the file was handed over; executeScript waits for the promise.
function dropFile(filename, json) {
  console.log('[cf-export] waiting for the import drop zone…');
  const t0 = Date.now();
  return new Promise(resolve => {
    const timer = setInterval(() => {
      const input = document.querySelector('.drop input[type="file"]');
      if (!input || input.disabled) {
        if (Date.now() - t0 > 5 * 60e3) {
          clearInterval(timer);
          console.warn('[cf-export] gave up: no import drop zone found on this page.');
          resolve(false);
        }
        return;
      }
      clearInterval(timer);
      const dt = new DataTransfer();
      dt.items.add(new File([json], filename, { type: 'application/json' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      console.log('[cf-export] handed', filename, 'to the import drop zone.');
      resolve(true);
    }, 300);
  });
}

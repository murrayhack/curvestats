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
function importOnDashboard(filename, json) {
  chrome.storage.local.get({ dashboardUrl: '' }, async ({ dashboardUrl }) => {
    if (!dashboardUrl) return;
    const { origin } = new URL(dashboardUrl);
    try {
      const tab = await chrome.tabs.create({ url: origin + '/import' });
      await waitForLoad(tab.id, origin);
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',   // run as page code, so the dashboard can read the File we create
        func: dropFile,
        args: [filename, json],
      });
    } catch (err) {
      console.warn('[cf-export] could not import on dashboard:', err);
    }
  });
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
// slider values when Modifiers is set to Custom.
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
  // No password is stored: Quick start generates a random one (the group joins by link).
  return { name: form.querySelector('#name')?.value || '', settings, modifiers };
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
function dropFile(filename, json) {
  console.log('[cf-export] waiting for the import drop zone…');
  const t0 = Date.now();
  const timer = setInterval(() => {
    const input = document.querySelector('.drop input[type="file"]');
    if (!input || input.disabled) {
      if (Date.now() - t0 > 5 * 60e3) {
        clearInterval(timer);
        console.warn('[cf-export] gave up: no import drop zone found on this page.');
      }
      return;
    }
    clearInterval(timer);
    const dt = new DataTransfer();
    dt.items.add(new File([json], filename, { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    console.log('[cf-export] handed', filename, 'to the import drop zone.');
  }, 300);
}

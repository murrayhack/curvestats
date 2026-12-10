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
// the dialog's own order (Gamemode comes before the variant that depends on it).
async function readRoomSettings() {
  const form = document.querySelector('.create-match-content form');
  if (!form) return { error: 'Open the Room settings dialog (Create room) first.' };
  // The advanced settings are only in the DOM once shown; #powers is one of them.
  if (!form.querySelector('#powers')) {
    document.querySelector('.popup-container .advanced-button')?.click();
    await new Promise(r => setTimeout(r, 500));
  }
  const settings = [...form.querySelectorAll('.toggle-buttons[id]')]
    .map(group => [group.id, group.querySelector(':scope > button.selected')?.textContent.trim()])
    .filter(([, label]) => label);
  // The room password itself is never stored; only whether one was used, so Quick start
  // can stop and let the user type it.
  const hasPassword = !!form.querySelector('#password')?.value;
  return { name: form.querySelector('#name')?.value || '', settings, hasPassword };
}

// Runs in the Curve Fever page. Clicks Create room on the main menu, applies the saved
// preset to the Room settings dialog and, with autoCreate, creates the room. The game UI
// appears a while after the page has loaded, hence the polling.
async function quickStart(preset, autoCreate) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const waitFor = async (fn, timeout) => {
    for (const t0 = Date.now(); Date.now() - t0 < timeout; await sleep(300)) {
      const v = fn();
      if (v) return v;
    }
    return null;
  };
  const notice = text => {
    const box = document.createElement('div');
    box.textContent = text;
    box.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483647;background:#112d45;color:#fff;' +
      'font:13px system-ui,sans-serif;padding:10px 12px;border-radius:8px;box-shadow:0 4px 16px #0008;max-width:320px';
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 8000);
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
  if (!preset) return;

  const form = await waitFor(() => document.querySelector('.create-match-content form'), 10e3);
  if (!form) { notice('Quick start: the Room settings dialog did not open.'); return; }
  if (!form.querySelector('#powers')) {
    document.querySelector('.popup-container .advanced-button')?.click();
    await sleep(500);
  }

  if (preset.name) {
    // The game is a React app: set the value through the native setter so React sees it.
    const input = form.querySelector('#name');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, preset.name);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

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
  if (missing.length) {
    notice(`Quick start: some saved settings no longer exist (${missing.join(', ')}). Check the dialog and save the preset again.`);
    return;   // don't create a room with settings the user didn't choose
  }
  const password = form.querySelector('#password');
  if (preset.hasPassword && password) {
    password.focus();
    notice('Quick start: settings applied. Type the room password, then click Create room.');
    return;
  }
  if (autoCreate) {
    [...form.querySelectorAll('button[type="submit"]')].find(b => /create room/i.test(b.textContent))?.click();
  }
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

const $ = id => document.getElementById(id);

const status = (msg, isErr = false) => {
  $('status').textContent = msg;
  $('status').className = isErr ? 'err' : '';
};

chrome.storage.local.get({ daysBack: 1, limit: '', openDashboard: true, dashboardUrl: '', postToSlack: false, slackWebhook: '' }, s => {
  $('daysBack').value = s.daysBack;
  $('limit').value = s.limit;
  $('openDashboard').checked = s.openDashboard && !!s.dashboardUrl;
  $('openDashboard').disabled = !s.dashboardUrl;
  // Posting reads the stats from the dashboard after the import, so it needs both.
  const canPost = () => $('openDashboard').checked && !!s.slackWebhook;
  $('postToSlack').checked = s.postToSlack && canPost();
  $('postToSlack').disabled = !canPost();
  $('postToSlack').parentElement.title = s.slackWebhook ? '' : 'Set a Slack webhook URL in the options';
  $('openDashboard').addEventListener('change', () => {
    $('postToSlack').disabled = !canPost();
    if (!canPost()) $('postToSlack').checked = false;
  });

  const hint = $('dashboardHint');
  const link = document.createElement('a');
  link.textContent = s.dashboardUrl ? 'Change' : 'Set dashboard URL';
  link.onclick = () => chrome.runtime.openOptionsPage();
  if (!s.dashboardUrl) { hint.append(link); return; }
  const host = new URL(s.dashboardUrl).host;
  chrome.permissions.contains({ origins: [new URL(s.dashboardUrl).origin + '/*'] }, ok => {
    if (!ok) link.textContent = 'Save again to allow access';
    hint.append(host + ' · ', link);
  });
});

// The background script finds or opens the Curve Fever tab and does the work, because
// this popup closes as soon as that tab gets focus.
const send = (msg, text) => {
  chrome.runtime.sendMessage(msg);
  status(text);
  setTimeout(() => window.close(), 1200);
};

$('run').addEventListener('click', () => {
  const opts = {
    daysBack: Math.max(1, Number($('daysBack').value) || 1),
    limit: Number($('limit').value) || null,
    openDashboard: $('openDashboard').checked,
  };
  chrome.storage.local.set({ daysBack: opts.daysBack, limit: opts.limit || '', openDashboard: opts.openDashboard, postToSlack: $('postToSlack').checked });
  send({ type: 'cf-export', opts }, 'Starting – follow progress on the page.');
});

$('quickstart').addEventListener('click', () => {
  chrome.storage.local.set({ autoCreate: $('autoCreate').checked });
  send({ type: 'cf-quickstart' }, 'Creating a room…');
});

// Room preset: saved from the game's open Room settings dialog, applied by Quick start.
const describePreset = p => {
  const get = id => p.settings.find(([k]) => k === id)?.[1];
  return [get('access'), get('gamemodeVersion') || get('gamemode'), get('ranked'), get('fieldSize') && `map ${get('fieldSize')}`,
    p.modifiers && 'custom modifiers', p.disabled?.powers && 'custom powers', p.disabled?.pickups && 'custom pickups']
    .filter(Boolean).join(' · ');
};
const showPreset = preset => {
  const hint = $('presetHint');
  hint.textContent = preset ? describePreset(preset) + ' · ' : 'No saved settings – opens Room settings · ';
  const link = document.createElement('a');
  link.textContent = preset ? 'Save again' : 'Save from open dialog';
  link.title = 'Open Create room in Curve Fever, set it up, then click here';
  link.onclick = async () => {
    const result = await chrome.runtime.sendMessage({ type: 'cf-save-preset' });
    if (result?.error) return status(result.error, true);
    showPreset(result);
    status('Room settings saved.');
  };
  hint.append(link);
};
chrome.storage.local.get({ roomPreset: null, autoCreate: true }, s => {
  $('autoCreate').checked = s.autoCreate;
  showPreset(s.roomPreset);
});

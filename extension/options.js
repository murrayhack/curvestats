const input = document.getElementById('dashboardUrl');
const webhookInput = document.getElementById('slackWebhook');
const status = document.getElementById('status');

const show = (text, isErr = false) => {
  status.textContent = text;
  status.className = isErr ? 'err' : '';
};

const emojiInput = document.getElementById('hatEmoji');
let defaultHatEmoji = '';

chrome.storage.local.get({ dashboardUrl: '', slackWebhook: '', hatEmoji: null }, async s => {
  input.value = s.dashboardUrl;
  webhookInput.value = s.slackWebhook;
  // The default lives in background.js, where the post is built.
  defaultHatEmoji = await chrome.runtime.sendMessage({ type: 'cf-default-hat-emoji' });
  emojiInput.value = s.hatEmoji ?? defaultHatEmoji;
});

const parse = value => {
  try { return new URL(value); } catch { return null; }
};

document.getElementById('save').addEventListener('click', async () => {
  const value = input.value.trim();
  const webhookValue = webhookInput.value.trim();
  const url = value ? parse(value) : null;
  if (value && (!url || !['http:', 'https:'].includes(url.protocol))) {
    show('Enter a full http(s):// dashboard URL.', true);
    return;
  }
  const webhook = webhookValue ? parse(webhookValue) : null;
  if (webhookValue && (!webhook || webhook.protocol !== 'https:' || webhook.host !== 'hooks.slack.com')) {
    show('The Slack webhook URL starts with https://hooks.slack.com/.', true);
    return;
  }
  // Access to the dashboard's site is needed to import the file there and read the stats,
  // and to Slack's to post them. Must be requested directly in the click handler, before
  // any other await.
  const origins = [url && url.origin + '/*', webhook && 'https://hooks.slack.com/*'].filter(Boolean);
  if (origins.length && !await chrome.permissions.request({ origins })) {
    show('Access to the dashboard site (and Slack) is needed for this to work.', true);
    return;
  }
  // Stored only when changed, so a later default (e.g. a new hat) reaches everyone else.
  const emoji = emojiInput.value.trim();
  if (!emoji || emoji === defaultHatEmoji.trim()) {
    await chrome.storage.local.remove('hatEmoji');
    emojiInput.value = defaultHatEmoji;
  } else {
    await chrome.storage.local.set({ hatEmoji: emoji });
  }
  chrome.storage.local.set({ dashboardUrl: url ? url.origin : '', slackWebhook: webhook ? webhook.href : '' }, () => {
    input.value = url ? url.origin : '';
    show('Saved.');
  });
});

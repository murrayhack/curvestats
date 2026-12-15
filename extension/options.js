const input = document.getElementById('dashboardUrl');
const webhookInput = document.getElementById('slackWebhook');
const status = document.getElementById('status');

const show = (text, isErr = false) => {
  status.textContent = text;
  status.className = isErr ? 'err' : '';
};

chrome.storage.local.get({ dashboardUrl: '', slackWebhook: '' }, s => {
  input.value = s.dashboardUrl;
  webhookInput.value = s.slackWebhook;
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
  chrome.storage.local.set({ dashboardUrl: url ? url.origin : '', slackWebhook: webhook ? webhook.href : '' }, () => {
    input.value = url ? url.origin : '';
    show('Saved.');
  });
});

const api = globalThis.browser || globalThis.chrome;
const defaults = { interval: 24, days: 30, notifications: true };
async function schedule() {
  const { settings = defaults } = await api.storage.local.get('settings');
  await api.alarms.clear('eol-refresh');
  await api.alarms.create('eol-refresh', { delayInMinutes: Math.max(1, Number(settings.interval) || 24) * 60 });
}
async function badge(products, settings) {
  let expired = 0, upcoming = 0;
  for (const item of products) {
    if (!item.release) continue;
    const days = daysUntil(item.release.eolFrom);
    if (item.release.isEol === true || (days !== null && days < 0)) expired++;
    else if (days !== null && days <= settings.days) upcoming++;
  }
  const total = expired + upcoming;
  const text = total ? String(total) : '';
  await api.action.setBadgeText({ text });
  await api.action.setTitle({ title: `Fin de soporte: ${expired} sin soporte, ${upcoming} próximos a caducar` });
  if (text) await api.action.setBadgeBackgroundColor({ color: expired ? '#a33a36' : '#946400' });
}
async function refreshAndSchedule() { try { await refresh(); } finally { await schedule(); } }
api.runtime.onInstalled.addListener(() => { refreshAndSchedule().catch(console.error); });
api.runtime.onStartup.addListener(() => { refreshAndSchedule().catch(console.error); });
api.alarms.onAlarm.addListener(alarm => { if (alarm.name === 'eol-refresh') refreshAndSchedule().catch(console.error); });
api.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.settings) schedule().catch(console.error);
  if (changes.products || changes.settings) api.storage.local.get(['products', 'settings']).then(({ products = [], settings = defaults }) => badge(products, settings)).catch(console.error);
});
api.notifications?.onClicked.addListener(id => { if (id === 'eol-alert') { api.notifications.clear(id); api.tabs.create({ url: api.runtime.getURL('src/main.html') + '?tab=1' }); } });
api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const action = message.type === 'refresh' ? refresh() : message.type === 'catalog' ? request('products/') : message.type === 'product' ? request(`products/${encodeURIComponent(message.slug)}/`) : null;
  if (!action) return;
  action.then(result => sendResponse({ result }), error => sendResponse({ error: error.message }));
  return true;
});

const api = globalThis.browser || globalThis.chrome;
const defaults = { interval: 24, days: 30, notifications: true };
let activeRefresh;

async function request(path) {
  const response = await fetch(`https://endoflife.date/api/v1/${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  return data.result;
}
async function schedule() {
  const { settings = defaults } = await api.storage.local.get('settings');
  await api.alarms.clear('eol-refresh');
  await api.alarms.create('eol-refresh', { delayInMinutes: Math.max(1, Number(settings.interval) || 24) * 60 });
}
function daysUntil(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
  const now = new Date();
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}
async function badge(products, settings) {
  const count = products.filter(item => {
    const days = daysUntil(item.release?.eolFrom);
    return item.release && (item.release.isEol === true || (days !== null && days <= settings.days));
  }).length;
  await api.action.setBadgeText({ text: count ? String(count) : '' });
  if (count) await api.action.setBadgeBackgroundColor({ color: '#a33a36' });
}
async function refresh() {
  if (activeRefresh) return activeRefresh;
  activeRefresh = (async () => {
    const { products = [], settings = defaults } = await api.storage.local.get(['products', 'settings']);
    const results = await Promise.all([...new Set(products.map(item => item.slug))].map(async slug => {
      try { return [slug, await request(`products/${encodeURIComponent(slug)}/`)]; }
      catch { return [slug, null]; }
    }));
    const data = new Map(results);
    const { products: current = [] } = await api.storage.local.get('products');
    let failures = 0;
    const notices = [];
    const updated = current.map(item => {
      const product = data.get(item.slug);
      if (product === undefined) return item;
      if (!product || !Array.isArray(product.releases)) { failures++; return { ...item, error: 'No se pudo actualizar' }; }
      const release = item.cycle ? product.releases.find(entry => entry.name === item.cycle) : product.releases[0];
      if (!release) { failures++; return { ...item, error: 'Ciclo no disponible' }; }
      const days = daysUntil(release.eolFrom);
      const state = release.isEol === true || (days !== null && days < 0) ? 'expired' : days !== null && days <= settings.days ? 'soon' : '';
      const noticeKey = state ? `${release.name}:${release.eolFrom}:${state}` : '';
      if (settings.notifications && noticeKey && noticeKey !== item.noticeKey) notices.push(`${product.label || item.name} ${release.name}: ${state === 'expired' ? 'sin soporte' : `fin de soporte en ${days} días`}`);
      const index = product.releases.indexOf(release);
      const newer = index > 0 ? product.releases.slice(0, index).find(entry => entry.isEol === false && (!entry.releaseDate || entry.releaseDate <= new Date().toISOString().slice(0, 10))) : null;
      return { ...item, name: product.label || item.name, release, newer: newer ? { name: newer.name, latest: newer.latest?.name, isLts: newer.isLts } : null, noticeKey: settings.notifications ? noticeKey : '', error: '' };
    });
    const lastUpdated = Date.now();
    await api.storage.local.set({ products: updated, lastUpdated, refreshErrors: failures });
    await badge(updated, settings);
    if (notices.length && api.notifications) await api.notifications.create('eol-alert', { type: 'basic', iconUrl: api.runtime.getURL('src/icon.png'), title: 'Fin de soporte', message: notices.join('\n').slice(0, 500) });
    return { failures };
  })().finally(() => { activeRefresh = null; });
  return activeRefresh;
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

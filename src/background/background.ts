import { DEFAULT_SETTINGS } from '../models/settings';
import { api } from '../services/webextension';
import { badge, refresh } from '../services/eol-refresh-service';
import { request } from '../services/eol-api';

async function schedule(): Promise<void> {
  const { settings = DEFAULT_SETTINGS } = await api.storage.local.get('settings');
  await api.alarms.clear('eol-refresh');
  await api.alarms.create('eol-refresh', {
    delayInMinutes: Math.max(1, Number(settings.interval) || 24) * 60
  });
}

async function refreshAndSchedule(): Promise<void> {
  try {
    await refresh();
  } finally {
    await schedule();
  }
}

api.runtime.onInstalled.addListener(() => {
  void refreshAndSchedule().catch(console.error);
});
api.runtime.onStartup.addListener(() => {
  void refreshAndSchedule().catch(console.error);
});
api.alarms.onAlarm.addListener((alarm: { name: string }) => {
  if (alarm.name === 'eol-refresh') {
    void refreshAndSchedule().catch(console.error);
  }
});
api.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => {
  if (area !== 'local') {
    return;
  }
  if (changes.settings) {
    void schedule().catch(console.error);
  }
  if (changes.products || changes.settings) {
    void api.storage.local.get(['products', 'settings']).then(({ products = [], settings = DEFAULT_SETTINGS }) => badge(products, settings)).catch(console.error);
  }
});
api.notifications?.onClicked.addListener((id: string) => {
  if (id === 'eol-alert') {
    void api.notifications.clear(id);
    void api.tabs.create({ url: `${api.runtime.getURL('src/main.html')}?tab=1` });
  }
});
api.runtime.onMessage.addListener((message: any, _sender: unknown, sendResponse: (response: unknown) => void) => {
  const action = message.type === 'refresh'
    ? refresh()
    : message.type === 'catalog'
      ? request('products/')
      : message.type === 'product'
        ? request(`products/${encodeURIComponent(message.slug)}/`)
        : null;
  if (!action) {
    return;
  }
  void action.then((result) => sendResponse({ result }), (error: Error) => sendResponse({ error: error.message }));
  return true;
});

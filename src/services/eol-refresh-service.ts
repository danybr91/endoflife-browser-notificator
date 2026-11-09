import type { Product } from '../models/product';
import { DEFAULT_SETTINGS, type Settings } from '../models/settings';
import { api } from './webextension';
import { request } from './eol-api';

let activeRefresh: Promise<{ failures: number }> | null = null;

function daysUntil(date?: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    return null;
  }
  const now = new Date();
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

function notification(item: Product, product: any, release: any, settings: Settings, days: number | null, state: string): string | null {
  const noticeKey = state ? `${release.name}:${release.eolFrom}:${state}` : '';
  if (!settings.notifications || !noticeKey || noticeKey === item.noticeKey) {
    return null;
  }
  const status = state === 'expired' ? 'sin soporte' : `fin de soporte en ${days} días`;
  return `${product.label || item.name} ${release.name}: ${status}`;
}

function latestReleaseData(product: any, release: any): Pick<Product, 'latestCycle' | 'latestVersion' | 'latestLink' | 'newer'> {
  const today = new Date().toISOString().slice(0, 10);
  const latest = product.releases.find((entry: any) => !entry.releaseDate || entry.releaseDate <= today);
  const index = product.releases.indexOf(release);
  const newer = index > 0
    ? product.releases.slice(0, index).find((entry: any) => entry.isEol === false && (!entry.releaseDate || entry.releaseDate <= today))
    : null;
  const latestCycle = latest?.name || null;
  return {
    latestCycle,
    latestVersion: latest?.latest?.name || latestCycle,
    latestLink: latest?.latest?.link || null,
    newer: newer ? { name: newer.name, latest: newer.latest?.name, isLts: newer.isLts } : null
  };
}

function updateProduct(item: Product, product: any, settings: Settings): { item: Product; notice: string | null; failed: boolean } {
  if (product === undefined) {
    return { item, notice: null, failed: false };
  }
  if (!product || !Array.isArray(product.releases)) {
    return { item: { ...item, error: 'No se pudo actualizar' }, notice: null, failed: true };
  }

  const release = item.cycle ? product.releases.find((entry: any) => entry.name === item.cycle) : product.releases[0];
  if (!release) {
    return { item: { ...item, error: 'Ciclo no disponible' }, notice: null, failed: true };
  }

  const days = daysUntil(release.eolFrom);
  const expired = release.isEol === true || (days !== null && days < 0);
  const state = expired ? 'expired' : days !== null && days <= settings.days ? 'soon' : '';
  const noticeKey = state ? `${release.name}:${release.eolFrom}:${state}` : '';
  const update = latestReleaseData(product, release);
  return {
    item: {
      ...item,
      name: product.label || item.name,
      release,
      ...update,
      noticeKey: settings.notifications ? noticeKey : '',
      error: ''
    },
    notice: notification(item, product, release, settings, days, state),
    failed: false
  };
}

async function runRefresh(): Promise<{ failures: number }> {
  const stored = await api.storage.local.get(['products', 'settings']);
  const products: Product[] = stored.products || [];
  const settings: Settings = { ...DEFAULT_SETTINGS, ...stored.settings };
  const results = await Promise.all([...new Set(products.map((item) => item.slug))].map(async (slug) => {
    try {
      return [slug, await request(`products/${encodeURIComponent(slug)}/`)] as const;
    } catch {
      return [slug, null] as const;
    }
  }));
  const data = new Map(results);
  const current: Product[] = (await api.storage.local.get('products')).products || [];
  const updates = current.map((item) => updateProduct(item, data.get(item.slug), settings));
  const failures = updates.filter((result) => result.failed).length;
  const notices = updates.map((result) => result.notice).filter((notice): notice is string => Boolean(notice));
  const updated = updates.map((result) => result.item);
  const lastUpdated = Date.now();

  await api.storage.local.set({ products: updated, lastUpdated, refreshErrors: failures });
  await badge(updated, settings);
  if (notices.length && api.notifications) {
    await api.notifications.create('eol-alert', {
      type: 'basic',
      iconUrl: api.runtime.getURL('src/icon.png'),
      title: 'Fin de soporte',
      message: notices.join('\n').slice(0, 500)
    });
  }
  return { failures };
}

export async function refresh(): Promise<{ failures: number }> {
  if (activeRefresh) {
    return activeRefresh;
  }
  activeRefresh = runRefresh().finally(() => {
    activeRefresh = null;
  });
  return activeRefresh;
}

export async function badge(products: Product[], settings: Settings): Promise<void> {
  let expired = 0;
  let upcoming = 0;
  for (const item of products) {
    if (!item.release) {
      continue;
    }
    const days = daysUntil(item.release.eolFrom);
    if (item.release.isEol === true || (days !== null && days < 0)) {
      expired++;
    } else if (days !== null && days <= settings.days) {
      upcoming++;
    }
  }

  const total = expired + upcoming;
  const text = total ? String(total) : '';
  await api.action.setBadgeText({ text });
  await api.action.setTitle({ title: `Fin de soporte: ${expired} sin soporte, ${upcoming} próximos a caducar` });
  if (text) {
    await api.action.setBadgeBackgroundColor({ color: expired ? '#a33a36' : '#ffca28' });
    await api.action.setBadgeTextColor({ color: expired ? '#ffffff' : '#000000' });
  }
}

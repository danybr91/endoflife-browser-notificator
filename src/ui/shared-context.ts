import type { Product, ProductCatalogEntry, ProductGroup } from '../models/product';
import { DEFAULT_SETTINGS, type Settings } from '../models/settings';
import { api } from '../services/webextension';

export const defaults = DEFAULT_SETTINGS;

export const appState: {
  products: Product[];
  groups: ProductGroup[];
  settings: Settings;
  catalog: Array<ProductCatalogEntry | string> | null;
  selected: ProductCatalogEntry | null;
  editing: Product | null;
  searchTimer: ReturnType<typeof setTimeout> | null;
} = {
  products: [],
  groups: [],
  settings: defaults,
  catalog: null,
  selected: null,
  editing: null,
  searchTimer: null
};

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id)! as T;

let notificationTimer: ReturnType<typeof setTimeout> | undefined;

export function showNotification(message: string): void {
  clearTimeout(notificationTimer);
  const toast = $('notification-toast');
  const progress = toast.querySelector<HTMLElement>('.notification-progress')!;
  $('notification-text').textContent = message;
  toast.hidden = false;
  progress.style.animation = 'none';
  void progress.offsetWidth;
  progress.style.animation = 'notification-countdown 4000ms linear forwards';
  notificationTimer = setTimeout(() => { toast.hidden = true; }, 4000);
}

export async function send(message: Record<string, unknown>): Promise<any> {
  const response = await api.runtime.sendMessage(message);
  if (response?.error) {
    throw new Error(response.error);
  }
  return response.result;
}

export function showMessage(message: string, error = false): void {
  $('message-text').textContent = message;
  $('message').className = error ? 'error' : '';
  $('message').hidden = !message;
}

export function page(name: 'list' | 'form' | 'settings'): void {
  for (const id of ['list', 'form', 'settings']) $(`${id}-page`).hidden = id !== name;
  $('list-controls').hidden = name !== 'list';
  $('back').hidden = name === 'list';
  $('add').hidden = name !== 'list';
  $('settings').hidden = name !== 'list';
  showMessage('');
}

export function daysUntil(date?: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    return null;
  }
  const now = new Date();
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

export function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  if (appState.settings.dateFormat === 'yyyy-mm-dd') return date;
  return appState.settings.dateFormat === 'mm/dd/yyyy' ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
}

export function node(tag: string, text: string, className?: string): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) {
    element.className = className;
  }
  return element;
}

export function iconButton(icon: string, title: string, action: () => void | Promise<void>): HTMLButtonElement {
  const button = node('button', '') as HTMLButtonElement;
  button.type = 'button';
  button.title = title;
  button.setAttribute('aria-label', title);
  const span = node('span', '', `icon ${icon}`);
  span.setAttribute('aria-hidden', 'true');
  button.append(span);
  button.addEventListener('click', action);
  return button;
}

export function initializeSharedContext(): void {
  $('message-close').addEventListener('click', () => {
    $('message').hidden = true;
  });
}

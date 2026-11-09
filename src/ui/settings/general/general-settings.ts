import type { Settings } from '../../../models/settings';
import { api } from '../../../services/webextension';
import { $, appState, defaults, page, showMessage } from '../../shared-context';

function selectSettingsTab(name: string): void {
  for (const tab of document.querySelectorAll<HTMLElement>('[data-settings-tab]')) {
    const selected = tab.dataset.settingsTab === name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')!).hidden = !selected;
  }
}

export function initializeGeneralSettings(): void {
  const tabs = [...document.querySelectorAll<HTMLElement>('[data-settings-tab]')];
  for (const tab of tabs) {
    tab.addEventListener('click', () => selectSettingsTab(tab.dataset.settingsTab!));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        return;
      }
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(tabs.indexOf(tab) + direction + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  }

  $('settings').addEventListener('click', () => {
    ($('interval') as HTMLInputElement).value = String(appState.settings.interval);
    ($('days') as HTMLInputElement).value = String(appState.settings.days);
    ($('notifications') as HTMLInputElement).checked = appState.settings.notifications;
    ($('scale') as HTMLSelectElement).value = appState.settings.scale;
    ($('dateFormat') as HTMLSelectElement).value = appState.settings.dateFormat;
    selectSettingsTab('general-settings');
    page('settings');
  });

  let settingsSave = Promise.resolve();
  for (const key of ['interval', 'days', 'notifications', 'scale', 'dateFormat'] as const) {
    const input = $<HTMLInputElement>(key);
    input.addEventListener('blur', () => {
      if (!input.checkValidity()) {
        showMessage('Introduce un valor válido para este ajuste.', true);
        return;
      }
      const value = key === 'notifications'
        ? input.checked
        : key === 'scale' || key === 'dateFormat'
          ? input.value
          : Number(input.value);
      settingsSave = settingsSave.then(async () => {
        const stored = await api.storage.local.get('settings');
        appState.settings = { ...defaults, ...stored.settings, [key]: value } as Settings;
        await api.storage.local.set({ settings: appState.settings });
        showMessage('');
      }).catch(() => showMessage('No se pudo guardar el ajuste.', true));
    });
  }

  $('settings-form').addEventListener('submit', (event) => {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
  });
}

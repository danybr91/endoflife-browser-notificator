import { api } from './services/webextension';
import { initializeBackupSettings } from './ui/settings/backup/backup';
import { initializeGeneralSettings } from './ui/settings/general/general-settings';
import { initializeProductForm } from './ui/settings/products/form/form';
import { doRefresh, load, render } from './ui/reader/reader';
import { $, appState, initializeSharedContext, page, showMessage } from './ui/shared-context';

initializeSharedContext();
initializeProductForm();
initializeGeneralSettings();
initializeBackupSettings();

$('back').addEventListener('click', () => page('list'));
$('cancel').addEventListener('click', () => page('list'));
$('refresh').addEventListener('click', doRefresh);
$('search').addEventListener('input', render);
$('show-groups').addEventListener('click', async () => {
  const stored = await api.storage.local.get('settings');
  const settings = { ...appState.settings, ...stored.settings, showGroups: !appState.settings.showGroups };
  appState.settings = settings;
  $('show-groups').setAttribute('aria-pressed', String(settings.showGroups));
  render();
  await api.storage.local.set({ settings });
});
$('alerts-only').addEventListener('click', () => {
  const button = $('alerts-only');
  const states = ['all', 'soon', 'expired'];
  const state = states[(states.indexOf(button.dataset.state || 'all') + 1) % states.length];
  const labels: Record<string, string> = {
    all: 'Mostrando todos. Mostrar próximos a caducar',
    soon: 'Mostrando próximos a caducar. Mostrar caducados',
    expired: 'Mostrando caducados. Mostrar todos'
  };
  button.dataset.state = state;
  button.title = labels[state];
  button.setAttribute('aria-label', labels[state]);
  button.firstElementChild!.className = `icon ${state === 'all' ? 'list' : state === 'soon' ? 'bell' : 'circle-x'}`;
  render();
});
$('sort').addEventListener('change', () => {
  void api.storage.local.set({ sortOrder: ($('sort') as HTMLSelectElement).value });
  render();
});
$('open').addEventListener('click', () => {
  api.tabs.create({ url: `${api.runtime.getURL('src/main.html')}?tab=1` });
});

if (location.search.includes('tab=1')) {
  document.body.classList.add('tab');
}

api.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => {
  if (area === 'local' && (changes.products || changes.groups || changes.settings || changes.lastUpdated)) {
    void load();
  }
});

void load().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  showMessage(`No se pudo cargar la lista: ${message}`, true);
});

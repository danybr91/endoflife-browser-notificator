import { api } from './services/webextension';
import { initializeBackupSettings } from './ui/settings/backup/backup';
import { initializeGeneralSettings } from './ui/settings/general/general-settings';
import { initializeProductForm } from './ui/settings/products/form/form';
import { doRefresh, load, render } from './ui/reader/reader';
import { $, initializeSharedContext, page, showMessage } from './ui/shared-context';

initializeSharedContext();
initializeProductForm();
initializeGeneralSettings();
initializeBackupSettings();

$('back').addEventListener('click', () => page('list'));
$('cancel').addEventListener('click', () => page('list'));
$('refresh').addEventListener('click', doRefresh);
$('search').addEventListener('input', render);
$('alerts-only').addEventListener('click', () => {
  const button = $('alerts-only');
  button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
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

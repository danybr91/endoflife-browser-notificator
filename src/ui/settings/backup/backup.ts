import { api } from '../../../services/webextension';
import { $, appState, showMessage } from '../../shared-context';

function openImporter(): void {
  const url = `${api.runtime.getURL('src/dialog.html')}?view=import`;
  const opening = api.runtime.getPlatformInfo().then(({ os }: { os: string }) => {
    if (os === 'android') {
      return api.tabs.create({ url });
    }
    return api.windows
      ? api.windows.create({ type: 'popup', url, width: 460, height: 470 })
      : api.tabs.create({ url });
  });
  opening.catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    showMessage(`No se pudo abrir el importador: ${message}`, true);
  });
}

export function initializeBackupSettings(): void {
  $('export').addEventListener('click', () => {
    const backup = {
      products: appState.products.map(({ id, slug, name, cycle, groupId }) => ({ id, slug, name, cycle, groupId })),
      groups: appState.groups,
      settings: appState.settings
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fin-de-soporte.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('import').addEventListener('click', openImporter);
}

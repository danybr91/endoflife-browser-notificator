$('export').addEventListener('click', () => { const url = URL.createObjectURL(new Blob([JSON.stringify({ products: products.map(({ id, slug, name, cycle }) => ({ id, slug, name, cycle })), settings }, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'fin-de-soporte.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); });
function openImporter() {
  const url = `${api.runtime.getURL('src/dialog.html')}?view=import`;
  const opening = api.runtime.getPlatformInfo().then(({ os }) => {
    if (os === 'android') return api.tabs.create({ url });
    return api.windows
      ? api.windows.create({ type: 'popup', url, width: 460, height: 470 })
      : api.tabs.create({ url });
  });
  opening.catch(error => showMessage(`No se pudo abrir el importador: ${error.message}`, true));
}
$('import').addEventListener('click', openImporter);

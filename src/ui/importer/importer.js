function initializeImportView() {
  const api = globalThis.browser || globalThis.chrome;
  const $ = id => document.getElementById(id);
  const defaults = { interval: 24, days: 30, notifications: true, scale: 'shared' };
  const selectButton = $('select-import-file');
  const input = $('import-file');
  selectButton.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
  const file = input.files?.[0];
  if (!file) return;
  selectButton.disabled = true;
  $('import-error').hidden = true;
  $('import-result').hidden = true;
  $('import-progress').hidden = false;
  $('import-status').textContent = `Leyendo ${file.name}…`;
  try {
    const data = JSON.parse(await file.text());
    $('import-status').textContent = 'Validando el archivo…';
    if (!Array.isArray(data.products) || !data.products.every(product => typeof product.slug === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(product.slug) && typeof product.name === 'string' && typeof product.cycle === 'string')) throw new Error('El archivo no contiene una lista de productos válida.');
    const source = data.settings || {};
    const settings = {
      interval: Number.isInteger(source.interval) && source.interval >= 1 && source.interval <= 720 ? source.interval : defaults.interval,
      days: Number.isInteger(source.days) && source.days >= 0 && source.days <= 3650 ? source.days : defaults.days,
      notifications: typeof source.notifications === 'boolean' ? source.notifications : defaults.notifications,
      scale: ['shared', 'individual'].includes(source.scale) ? source.scale : defaults.scale
    };
    const products = data.products.map(product => ({ id: crypto.randomUUID(), slug: product.slug, name: product.name, cycle: product.cycle }));
    $('import-status').textContent = 'Guardando la configuración…';
    await api.storage.local.set({ products, settings });
    $('import-product-count').textContent = String(products.length);
    $('import-progress').hidden = true;
    $('import-status').textContent = 'La configuración se importó correctamente.';
    $('import-result').hidden = false;
    input.value = '';
    await api.runtime.sendMessage({ type: 'refresh' }).catch(() => {});
  } catch (error) {
    $('import-progress').hidden = true;
    $('import-status').textContent = 'No se pudo completar la importación.';
    $('import-error').textContent = error instanceof Error ? error.message : 'El archivo no es válido.';
    $('import-error').hidden = false;
    selectButton.disabled = false;
  }
  });
}

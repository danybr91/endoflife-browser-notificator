import type { Product } from '../../models/product';
import { DEFAULT_SETTINGS, type Settings } from '../../models/settings';
import { api } from '../../services/webextension';

function isValidProduct(product: any): boolean {
  return typeof product.slug === 'string'
    && /^[a-z0-9][a-z0-9-]*$/.test(product.slug)
    && typeof product.name === 'string'
    && typeof product.cycle === 'string';
}

function parseProducts(data: any): Product[] {
  if (!Array.isArray(data.products) || !data.products.every(isValidProduct)) {
    throw new Error('El archivo no contiene una lista de productos válida.');
  }
  return data.products.map((product: Product) => ({
    id: crypto.randomUUID(),
    slug: product.slug,
    name: product.name,
    cycle: product.cycle
  }));
}

function parseSettings(source: any): Settings {
  return {
    interval: Number.isInteger(source.interval) && source.interval >= 1 && source.interval <= 720 ? source.interval : DEFAULT_SETTINGS.interval,
    days: Number.isInteger(source.days) && source.days >= 0 && source.days <= 3650 ? source.days : DEFAULT_SETTINGS.days,
    notifications: typeof source.notifications === 'boolean' ? source.notifications : DEFAULT_SETTINGS.notifications,
    scale: ['shared', 'individual'].includes(source.scale) ? source.scale : DEFAULT_SETTINGS.scale
  };
}

async function importFile(file: File, input: HTMLInputElement, selectButton: HTMLButtonElement): Promise<void> {
  const $ = (id: string): HTMLElement => document.getElementById(id)!;
  $('import-error').hidden = true;
  $('import-result').hidden = true;
  $('import-progress').hidden = false;
  $('import-status').textContent = `Leyendo ${file.name}…`;

  try {
    const data = JSON.parse(await file.text());
    $('import-status').textContent = 'Validando el archivo…';
    const products = parseProducts(data);
    const settings = parseSettings(data.settings || {});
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
}

export function initializeImportView(): void {
  const $ = (id: string): HTMLElement => document.getElementById(id)!;
  const selectButton = $('select-import-file') as HTMLButtonElement;
  const input = $('import-file') as HTMLInputElement;
  selectButton.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    selectButton.disabled = true;
    void importFile(file, input, selectButton);
  });
}

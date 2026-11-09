import type { Product, ProductGroup } from '../../models/product';
import { populatedGroups } from '../../models/product';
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
    groupId: product.groupId,
    slug: product.slug,
    name: product.name,
    cycle: product.cycle
  }));
}

function parseGroups(data: any): ProductGroup[] {
  if (data.groups === undefined) return [];
  if (!Array.isArray(data.groups) || !data.groups.every((group: any) => group && typeof group.id === 'string' && group.id && typeof group.name === 'string' && (!group.parentId || typeof group.parentId === 'string'))) {
    throw new Error('El archivo no contiene una lista de grupos válida.');
  }
  const groups: ProductGroup[] = data.groups.map(({ id, name, parentId }: ProductGroup) => ({ id, name, parentId }));
  const ids = new Set(groups.map((group) => group.id));
  if (ids.size !== groups.length) throw new Error('Hay grupos duplicados.');
  for (const group of groups) {
    const visited = new Set([group.id]);
    let parent = group.parentId;
    while (parent) {
      if (!ids.has(parent) || visited.has(parent)) throw new Error('La jerarquía de grupos no es válida.');
      visited.add(parent);
      parent = groups.find((entry) => entry.id === parent)?.parentId;
    }
  }
  return groups;
}

function parseSettings(source: any): Settings {
  return {
    interval: Number.isInteger(source.interval) && source.interval >= 1 && source.interval <= 720 ? source.interval : DEFAULT_SETTINGS.interval,
    days: Number.isInteger(source.days) && source.days >= 0 && source.days <= 3650 ? source.days : DEFAULT_SETTINGS.days,
    notifications: typeof source.notifications === 'boolean' ? source.notifications : DEFAULT_SETTINGS.notifications,
    scale: ['shared', 'individual'].includes(source.scale) ? source.scale : DEFAULT_SETTINGS.scale,
    dateFormat: ['dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd'].includes(source.dateFormat) ? source.dateFormat : DEFAULT_SETTINGS.dateFormat,
    showGroups: typeof source.showGroups === 'boolean' ? source.showGroups : DEFAULT_SETTINGS.showGroups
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
    const groups = parseGroups(data);
    if (products.some((product) => product.groupId && !groups.some((group) => group.id === product.groupId))) {
      throw new Error('Un producto pertenece a un grupo inexistente.');
    }
    const settings = parseSettings(data.settings || {});
    $('import-status').textContent = 'Guardando la configuración…';
    await api.storage.local.set({ products, groups: populatedGroups(groups, products), settings });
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

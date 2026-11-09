import type { Product, ProductCatalogEntry } from '../../../../models/product';
import { api } from '../../../../services/webextension';
import { $, appState, node, page, send, showMessage } from '../../../shared-context';
import { doRefresh } from '../../../reader/reader';

function selectGroup(groupId = ''): void {
  const select = $<HTMLSelectElement>('product-group');
  select.replaceChildren(new Option('Sin grupo', ''));
  const appendGroups = (parentId?: string, prefix = ''): void => {
    for (const group of appState.groups.filter((entry) => entry.parentId === parentId)) {
      const label = `${prefix}${group.name}`;
      select.add(new Option(label, group.id));
      appendGroups(group.id, `${label} / `);
    }
  };
  appendGroups();
  select.value = groupId;
}

async function choose(product: ProductCatalogEntry, cycle = ''): Promise<void> {
  appState.selected = product;
  ($('product-search') as HTMLInputElement).value = product.label || product.name;
  $('suggestions').replaceChildren();
  ($('cycle') as HTMLSelectElement).disabled = true;
  try {
    const detail = await send({ type: 'product', slug: product.name });
    if (appState.selected !== product) {
      return;
    }
    const cycleSelect = $('cycle') as HTMLSelectElement;
    cycleSelect.replaceChildren(new Option('La más reciente', ''));
    for (const release of detail.releases || []) {
      cycleSelect.add(new Option(release.label || release.name, release.name));
    }
    cycleSelect.value = cycle;
    cycleSelect.disabled = false;
  } catch {
    appState.selected = null;
    showMessage('No se pudieron cargar las versiones.', true);
  }
}

export async function edit(item: Product): Promise<void> {
  appState.editing = item;
  selectGroup(item.groupId);
  page('form');
  await choose({ name: item.slug, label: item.name }, item.cycle);
}

export function initializeProductForm(): void {
  $('add').addEventListener('click', () => {
    appState.editing = null;
    appState.selected = null;
    ($('product-form') as HTMLFormElement).reset();
    selectGroup();
    $('suggestions').replaceChildren();
    ($('cycle') as HTMLSelectElement).replaceChildren(new Option('La más reciente', ''));
    ($('cycle') as HTMLSelectElement).disabled = true;
    $('form-title').textContent = 'Añadir software';
    page('form');
    ($('product-search') as HTMLInputElement).focus();
  });

  $('product-search').addEventListener('input', () => {
    appState.selected = null;
    ($('cycle') as HTMLSelectElement).disabled = true;
    $('suggestions').replaceChildren();
    if (appState.searchTimer) {
      clearTimeout(appState.searchTimer);
    }
    const query = ($('product-search') as HTMLInputElement).value.trim().toLocaleLowerCase();
    if (query.length < 2) {
      return;
    }

    appState.searchTimer = setTimeout(async () => {
      try {
        if (!appState.catalog) {
          appState.catalog = await send({ type: 'catalog' });
        }
        if (($('product-search') as HTMLInputElement).value.trim().toLocaleLowerCase() !== query) {
          return;
        }
        const matches = appState.catalog.filter((entry) => {
          const product = typeof entry === 'string' ? entry : `${entry.label || ''} ${entry.name} ${(entry.aliases || []).join(' ')}`;
          return product.toLocaleLowerCase().includes(query);
        });
        for (const entry of matches.slice(0, 12)) {
          const product = typeof entry === 'string' ? { name: entry, label: entry } : entry;
          const button = node('button', product.label || product.name) as HTMLButtonElement;
          button.type = 'button';
          if (product.label && product.label !== product.name) {
            button.append(node('small', product.name));
          }
          button.addEventListener('click', () => choose(product));
          $('suggestions').append(button);
        }
        if (!$('suggestions').children.length) {
          $('suggestions').append(node('p', 'Sin resultados.', 'help'));
        }
      } catch {
        showMessage('No se pudo cargar el catálogo. Comprueba la conexión.', true);
      }
    }, 250);
  });

  $('product-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const selected = appState.selected;
    const editing = appState.editing;
    const cycleSelect = $('cycle') as HTMLSelectElement;
    if (!selected || cycleSelect.disabled) {
      showMessage('Selecciona un producto del catálogo.', true);
      return;
    }
    const cycle = cycleSelect.value;
    if (appState.products.some((item) => item.id !== editing?.id && item.slug === selected.name && item.cycle === cycle)) {
      showMessage('Este producto y ciclo ya está en la lista.', true);
      return;
    }
    const item: Product = {
      id: editing?.id || crypto.randomUUID(),
      groupId: $<HTMLSelectElement>('product-group').value || undefined,
      slug: selected.name,
      name: selected.label || selected.name,
      cycle
    };
    appState.products = editing
      ? appState.products.map((product) => product.id === editing.id ? item : product)
      : [...appState.products, item];
    await api.storage.local.set({ products: appState.products });
    page('list');
    await doRefresh();
  });
}

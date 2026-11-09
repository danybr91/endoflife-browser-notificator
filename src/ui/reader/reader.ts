import type { Product, ProductGroup } from '../../models/product';
import { populatedGroups } from '../../models/product';
import { api } from '../../services/webextension';
import { $, appState, daysUntil, formatDate, iconButton, node, send, showMessage, showNotification } from '../shared-context';
import { lifecycle, lifecycleScale } from './lifecycle';
import type { LifecycleScale } from './lifecycle';
import { edit } from '../settings/products/form/form';

const openGroups = new Set<string>();

function groupMembers(groupId: string): Product[] {
  const descendants = (id: string): string[] => [id, ...appState.groups.filter((entry) => entry.parentId === id).flatMap((entry) => descendants(entry.id))];
  const ids = descendants(groupId);
  return appState.products.filter((item) => ids.includes(item.groupId || ''));
}

function productLink(item: Product): HTMLAnchorElement {
  const link = node('a', item.name) as HTMLAnchorElement;
  link.href = `https://endoflife.date/${encodeURIComponent(item.slug)}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function visibleProducts(): Product[] {
  const query = ($('search') as HTMLInputElement).value.trim().toLocaleLowerCase();
  const sort = ($('sort') as HTMLSelectElement).value;
  return appState.products
    .filter((item) => `${item.name} ${item.cycle || ''}`.toLocaleLowerCase().includes(query))
    .sort((a, b) => sort === 'custom' ? 0 : sort === 'name'
      ? a.name.localeCompare(b.name)
      : (daysUntil(a.release?.eolFrom) ?? Infinity) - (daysUntil(b.release?.eolFrom) ?? Infinity));
}

function enableReordering(row: HTMLElement, item: Product): void {
  const handle = node('span', '⋮⋮', 'drag-handle');
  handle.draggable = true;
  handle.title = `Arrastrar ${item.name} para reordenar`;
  handle.addEventListener('dragstart', (event) => {
    event.dataTransfer?.setData('text/plain', item.id);
  });
  row.addEventListener('dragover', (event) => event.preventDefault());
  row.addEventListener('drop', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const id = event.dataTransfer?.getData('text/plain');
    const from = appState.products.findIndex((product) => product.id === id);
    const to = appState.products.findIndex((product) => product.id === item.id);
    if (from < 0 || to < 0 || from === to) return;
    const [product] = appState.products.splice(from, 1);
    product.groupId = item.groupId;
    appState.products.splice(to, 0, product);
    appState.groups = populatedGroups(appState.groups, appState.products);
    ($('sort') as HTMLSelectElement).value = 'custom';
    await api.storage.local.set({ products: appState.products, groups: appState.groups, sortOrder: 'custom' });
    render();
  });
  row.prepend(handle);
}

function supportState(item: Product): 'expired' | 'soon' | null {
  if (!item.release) return null;
  const days = daysUntil(item.release.eolFrom);
  if (item.release.isEol === true || (days !== null && days < 0)) return 'expired';
  return days !== null && days <= appState.settings.days ? 'soon' : null;
}

function releaseState(item: Product): 'expired' | 'unknown' | 'current' | 'outdated' {
  const days = daysUntil(item.release?.eolFrom);
  if (item.release?.isEol === true || (days !== null && days < 0)) {
    return 'expired';
  }
  if (!item.latestCycle) {
    return 'unknown';
  }
  return item.release?.name === item.latestCycle ? 'current' : 'outdated';
}

function currentVersion(item: Product, state: string): HTMLSpanElement {
  const release = item.release!;
  const badge = node('span', release.latest?.name || release.name, `version-badge ${state}`) as HTMLSpanElement;
  const titles = {
    expired: 'Última versión del ciclo seguido: sin soporte',
    current: 'Última versión del ciclo seguido: actualizado',
    outdated: 'Última versión del ciclo seguido: hay un ciclo más reciente',
    unknown: 'Última versión del ciclo seguido: ciclo más reciente desconocido'
  };
  badge.title = titles[state as keyof typeof titles];
  return badge;
}

function latestVersion(item: Product): string | null {
  return item.latestVersion
    || (item.latestCycle === item.release?.name ? item.release.latest?.name : null)
    || (item.newer?.name === item.latestCycle ? item.newer.latest : null)
    || item.latestCycle;
}

function latestUrl(item: Product): string | undefined {
  if (!item.latestLink) {
    return undefined;
  }
  try {
    const url = new URL(item.latestLink);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function latestVersionBadge(item: Product, version: string | null): HTMLElement {
  const url = latestUrl(item);
  const badge = node(url ? 'a' : 'span', version || '—', 'version-badge latest') as HTMLAnchorElement;
  if (url) {
    badge.href = url;
    badge.target = '_blank';
    badge.rel = 'noopener noreferrer';
  }
  badge.title = url
    ? 'Abrir información de la versión más reciente'
    : item.latestCycle
      ? 'Última versión del ciclo más reciente'
      : 'Ciclo más reciente desconocido; actualiza los datos';
  badge.setAttribute('aria-label', `${badge.title}: ${badge.textContent}`);
  return badge;
}

function itemHeading(item: Product): HTMLElement {
  const heading = node('div', '', 'item-heading');
  const title = node('strong', '');
  title.append(productLink(item));
  heading.append(title);
  if (!item.release) {
    return heading;
  }

  const state = releaseState(item);
  const current = currentVersion(item, state);
  const latest = latestVersion(item);
  heading.append(current);
  if (!latest || latest !== current.textContent) {
    heading.append(latestVersionBadge(item, latest));
  }
  return heading;
}

function itemRow(item: Product, scale: LifecycleScale | null, reorder = true): HTMLElement {
  const state = supportState(item);
  const row = node('article', '', state === 'expired' ? 'item alert-danger' : state === 'soon' ? 'item alert-warning' : 'item');
  if (reorder) enableReordering(row, item);
  const head = node('div', '', 'item-head');
  head.append(
    itemHeading(item),
    iconButton('pencil', `Editar ${item.name}`, () => edit(item)),
    iconButton('trash', `Eliminar ${item.name}`, async () => {
      if (!confirm(`¿Eliminar ${item.name}?`)) {
        return;
      }
      appState.products = appState.products.filter((product) => product.id !== item.id);
      appState.groups = populatedGroups(appState.groups, appState.products);
      await api.storage.local.set({ products: appState.products, groups: appState.groups });
    })
  );
  row.append(head);
  if (item.release) {
    const itemScale = appState.settings.scale === 'individual' ? lifecycleScale([item]) : scale;
    row.append(lifecycle(item, itemScale!));
  } else {
    row.append(node('div', 'Pendiente de actualización', 'meta'));
  }
  if (item.error) {
    row.append(node('div', `${item.error}. Se muestran los últimos datos disponibles.`, 'meta'));
  }
  return row;
}

function groupRow(group: ProductGroup, items: Product[], groups: ProductGroup[], scale: LifecycleScale | null): HTMLElement {
  const details = document.createElement('details');
  details.className = 'product-group';
  details.open = openGroups.has(group.id);
  details.addEventListener('toggle', () => {
    if (details.open) openGroups.add(group.id);
    else openGroups.delete(group.id);
  });
  const summary = document.createElement('summary');
  summary.addEventListener('dragover', (event) => {
    event.preventDefault();
    summary.classList.add('drop-target');
  });
  summary.addEventListener('dragleave', () => summary.classList.remove('drop-target'));
  summary.addEventListener('drop', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    summary.classList.remove('drop-target');
    const item = appState.products.find((product) => product.id === event.dataTransfer?.getData('text/plain'));
    if (!item || item.groupId === group.id) return;
    item.groupId = group.id;
    openGroups.add(group.id);
    appState.groups = populatedGroups(appState.groups, appState.products);
    await api.storage.local.set({ products: appState.products, groups: appState.groups });
  });
  summary.append(node('strong', group.name));
  const members = groupMembers(group.id);
  for (const [state, label] of [['soon', 'próximos a caducar'], ['expired', 'caducados']] as const) {
    const count = members.filter((item) => supportState(item) === state).length;
    if (count) summary.append(node('span', `${count} ${label}`, `version-badge ${state === 'soon' ? 'outdated' : 'expired'} group-count`));
  }
  details.append(summary);
  details.append(...groupContents(group.id, items, groups, scale));
  return details;
}

function groupContents(parentId: string | undefined, items: Product[], groups: ProductGroup[], scale: LifecycleScale | null): HTMLElement[] {
  const products = items.filter((item) => parentId ? item.groupId === parentId : !appState.groups.some((group) => group.id === item.groupId));
  const children = groups.filter((group) => group.parentId === parentId);
  const entries = [
    ...products.map((item) => ({ date: daysUntil(item.release?.eolFrom) ?? Infinity, render: () => itemRow(item, scale) })),
    ...children.map((group) => ({
      date: Math.min(...groupMembers(group.id).map((item) => daysUntil(item.release?.eolFrom) ?? Infinity)),
      render: () => groupRow(group, items, groups, scale)
    }))
  ];
  if ($<HTMLSelectElement>('sort').value === 'date') entries.sort((a, b) => a.date - b.date);
  return entries.map((entry) => entry.render());
}

$('list').addEventListener('dragover', (event) => {
  if (event.target === event.currentTarget) event.preventDefault();
});
$('list').addEventListener('drop', async (event) => {
  if (event.target !== event.currentTarget) return;
  event.preventDefault();
  const item = appState.products.find((product) => product.id === event.dataTransfer?.getData('text/plain'));
  if (!item?.groupId) return;
  item.groupId = undefined;
  appState.groups = populatedGroups(appState.groups, appState.products);
  await api.storage.local.set({ products: appState.products, groups: appState.groups });
});

export function render(): void {
  const list = $('list');
  list.replaceChildren();
  const filter = $('alerts-only').dataset.state || 'all';
  const items = visibleProducts().filter((item) => filter === 'all' || supportState(item) === filter);
  if (!items.length) {
    const message = filter !== 'all' && appState.products.length
      ? `No hay productos ${filter === 'soon' ? 'próximos a caducar' : 'caducados'} para esta búsqueda.`
      : appState.products.length
      ? 'No hay resultados para esta búsqueda.'
      : 'Añade software para consultar su fin de soporte.';
    list.append(node('p', message, 'empty-message'));
    return;
  }
  const scale = lifecycleScale(items);
  if (filter !== 'all' || !appState.settings.showGroups) {
    list.append(...items.map((item) => itemRow(item, scale, false)));
    return;
  }
  const groups = populatedGroups(appState.groups, items);
  list.append(...groupContents(undefined, items, groups, scale));
}

export async function load(): Promise<void> {
  const data = await api.storage.local.get(['products', 'groups', 'settings', 'lastUpdated', 'refreshErrors', 'sortOrder']);
  appState.products = Array.isArray(data.products) ? data.products : [];
  const groups = Array.isArray(data.groups) ? data.groups : [];
  appState.groups = populatedGroups(groups, appState.products);
  if (appState.groups.length !== groups.length) {
    await api.storage.local.set({ groups: appState.groups });
  }
  ($('sort') as HTMLSelectElement).value = ['date', 'name', 'custom'].includes(data.sortOrder) ? data.sortOrder : 'date';
  appState.settings = { ...appState.settings, ...data.settings };
  $('show-groups').setAttribute('aria-pressed', String(appState.settings.showGroups));
  const updated = data.lastUpdated ? new Date(data.lastUpdated) : null;
  const date = updated ? `${updated.getFullYear()}-${String(updated.getMonth() + 1).padStart(2, '0')}-${String(updated.getDate()).padStart(2, '0')}` : '';
  const updatedText = updated ? `${formatDate(date)} ${updated.toLocaleTimeString()}` : '';
  $('updated').textContent = updated ? `Actualizado ${updatedText}` : 'Sin actualizar';
  $('updated').title = updatedText;
  render();
  if (data.refreshErrors) {
    showMessage(`No se pudieron actualizar ${data.refreshErrors} productos.`, true);
  }
}

export async function doRefresh(): Promise<void> {
  const button = $<HTMLButtonElement>('refresh');
  button.disabled = true;
  button.classList.add('is-refreshing');
  button.setAttribute('aria-busy', 'true');
  button.setAttribute('aria-label', 'Actualizando');
  button.title = 'Actualizando';
  showMessage('');
  try {
    const result = await send({ type: 'refresh' });
    await load();
    if (!result.failures) {
      showMessage('');
      showNotification('Actualización completada.');
    }
  } catch {
    showMessage('No se pudo actualizar. Comprueba la conexión.', true);
  } finally {
    button.disabled = false;
    button.classList.remove('is-refreshing');
    button.setAttribute('aria-busy', 'false');
    button.setAttribute('aria-label', 'Actualizar');
    button.title = 'Actualizar';
  }
}

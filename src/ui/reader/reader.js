function productLink(item, label, className) {
  const link = node('a', label, className);
  link.href = `https://endoflife.date/${encodeURIComponent(item.slug)}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}
function render() {
  const list = $('list'); list.replaceChildren();
  const query = $('search').value.trim().toLocaleLowerCase();
  const items = products.filter(item => `${item.name} ${item.cycle || ''}`.toLocaleLowerCase().includes(query)).sort((a,b) => $('sort').value === 'name' ? a.name.localeCompare(b.name) : (daysUntil(a.release?.eolFrom) ?? Infinity) - (daysUntil(b.release?.eolFrom) ?? Infinity));
  if (!items.length) { list.append(node('p', products.length ? 'No hay resultados para esta búsqueda.' : 'Añade software para consultar su fin de soporte.', 'empty-message')); return; }
  const scale = lifecycleScale(items);
  for (const item of items) {
    const alertDays = daysUntil(item.release?.eolFrom);
    const expired = item.release && (item.release.isEol === true || (alertDays !== null && alertDays < 0));
    const warning = item.release && !expired && alertDays !== null && alertDays <= settings.days;
    const row = node('article', '', expired ? 'item alert-danger' : warning ? 'item alert-warning' : 'item'), head = node('div', '', 'item-head');
    const heading = node('div', '', 'item-heading');
    const title = node('strong', '');
    title.append(productLink(item, item.name));
    heading.append(title);
    if (item.release) {
      const days = daysUntil(item.release.eolFrom);
      const expired = item.release.isEol === true || (days !== null && days < 0);
      const state = expired ? 'expired' : !item.latestCycle ? 'unknown' : item.release.name === item.latestCycle ? 'current' : 'outdated';
      const current = node('span', item.release.latest?.name || item.release.name, `version-badge ${state}`);
      current.title = expired ? 'Última versión del ciclo seguido: sin soporte' : state === 'current' ? 'Última versión del ciclo seguido: actualizado' : state === 'outdated' ? 'Última versión del ciclo seguido: hay un ciclo más reciente' : 'Última versión del ciclo seguido: ciclo más reciente desconocido';
      const latestVersion = item.latestVersion || (item.latestCycle === item.release.name ? item.release.latest?.name : item.newer?.name === item.latestCycle ? item.newer?.latest : null) || item.latestCycle;
      let latestUrl;
      try {
        const url = new URL(item.latestLink);
        if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) latestUrl = url.href;
      } catch {}
      const latest = node(latestUrl ? 'a' : 'span', latestVersion || '—', 'version-badge latest');
      if (latestUrl) { latest.href = latestUrl; latest.target = '_blank'; latest.rel = 'noopener noreferrer'; }
      latest.title = latestUrl ? 'Abrir información de la versión más reciente' : item.latestCycle ? 'Última versión del ciclo más reciente' : 'Ciclo más reciente desconocido; actualiza los datos';
      latest.setAttribute('aria-label', `${latest.title}: ${latest.textContent}`);
      heading.append(current);
      if (!latestVersion || latestVersion !== current.textContent) heading.append(latest);
    }
    head.append(heading, iconButton('pencil', `Editar ${item.name}`, () => edit(item)), iconButton('trash', `Eliminar ${item.name}`, async () => { if (!confirm(`¿Eliminar ${item.name}?`)) return; products = products.filter(p => p.id !== item.id); await api.storage.local.set({ products }); }));
    row.append(head);
    if (item.release) {
      const release = item.release, days = daysUntil(release.eolFrom);
      let status = 'Fecha de fin de soporte desconocida', kind = '';
      if (days !== null) { status = days < 0 ? `Sin soporte desde ${release.eolFrom}` : days === 0 ? 'El soporte termina hoy' : `Fin de soporte en ${days} días · ${release.eolFrom}`; kind = days < 0 ? 'expired' : days <= settings.days ? 'soon' : ''; }
      else if (release.isEol === true) { status = 'Sin soporte · fecha desconocida'; kind = 'expired'; }
      row.append(lifecycle(item, status, settings.scale === 'individual' ? lifecycleScale([item]) : scale));
    } else row.append(node('div', 'Pendiente de actualización', 'meta'));
    if (item.error) row.append(node('div', `${item.error}. Se muestran los últimos datos disponibles.`, 'meta'));
    list.append(row);
  }
}
async function load() { const data = await api.storage.local.get(['products', 'settings', 'lastUpdated', 'refreshErrors']); products = Array.isArray(data.products) ? data.products : []; settings = { ...defaults, ...data.settings }; $('updated').textContent = data.lastUpdated ? `Actualizado ${new Date(data.lastUpdated).toLocaleString()}` : 'Sin actualizar'; $('updated').title = data.lastUpdated ? new Date(data.lastUpdated).toLocaleString() : ''; render(); if (data.refreshErrors) showMessage(`No se pudieron actualizar ${data.refreshErrors} productos.`, true); }
async function doRefresh() { $('refresh').disabled = true; showMessage('Actualizando…'); try { const result = await send({ type: 'refresh' }); await load(); if (!result.failures) showMessage('Actualización completada.'); } catch { showMessage('No se pudo actualizar. Comprueba la conexión.', true); } finally { $('refresh').disabled = false; } }

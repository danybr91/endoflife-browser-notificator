const views = {
  import: {
    templateId: 'dialog-view-import',
    title: 'Importar configuración',
    initialize: initializeImportView
  }
};

try {
  const view = views[new URLSearchParams(location.search).get('view')];
  if (!view) throw new Error('No se encontró la vista solicitada.');
  const template = document.getElementById(view.templateId);
  if (!template) throw new Error('No se encontró la plantilla de la vista.');
  document.getElementById('dialog-content').replaceChildren(template.content.cloneNode(true));
  document.getElementById('dialog-title').textContent = view.title;
  document.title = `${view.title} · Fin de soporte`;
  view.initialize();
} catch (error) {
  const message = document.createElement('p');
  message.className = 'error';
  message.setAttribute('role', 'alert');
  message.textContent = error instanceof Error ? error.message : String(error);
  document.getElementById('dialog-content').replaceChildren(message);
}

$('settings').addEventListener('click', () => { $('interval').value = settings.interval; $('days').value = settings.days; $('notifications').checked = settings.notifications; $('scale').value = settings.scale; page('settings'); });
let settingsSave = Promise.resolve();
for (const key of ['interval', 'days', 'notifications', 'scale']) {
  const input = $(key);
  input.addEventListener('blur', () => {
    if (!input.checkValidity()) {
      showMessage('Introduce un valor válido para este ajuste.', true);
      return;
    }
    const value = key === 'notifications' ? input.checked : key === 'scale' ? input.value : Number(input.value);
    settingsSave = settingsSave.then(async () => {
      const stored = await api.storage.local.get('settings');
      settings = { ...defaults, ...stored.settings, [key]: value };
      await api.storage.local.set({ settings });
      showMessage('');
    }).catch(() => showMessage('No se pudo guardar el ajuste.', true));
  });
}
$('settings-form').addEventListener('submit', event => { event.preventDefault(); document.activeElement?.blur(); });

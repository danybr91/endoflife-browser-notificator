function selectSettingsTab(name) {
  for (const tab of document.querySelectorAll('[data-settings-tab]')) {
    const selected = tab.dataset.settingsTab === name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !selected;
  }
}
for (const tab of document.querySelectorAll('[data-settings-tab]')) {
  tab.addEventListener('click', () => selectSettingsTab(tab.dataset.settingsTab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...document.querySelectorAll('[data-settings-tab]')];
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const next = tabs[(tabs.indexOf(tab) + direction + tabs.length) % tabs.length];
    next.focus();
    next.click();
  });
}
$('settings').addEventListener('click', () => { $('interval').value = settings.interval; $('days').value = settings.days; $('notifications').checked = settings.notifications; $('scale').value = settings.scale; selectSettingsTab('general-settings'); page('settings'); });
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

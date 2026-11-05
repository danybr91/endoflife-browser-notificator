$('back').addEventListener('click', () => page('list')); $('cancel').addEventListener('click', () => page('list')); $('refresh').addEventListener('click', doRefresh); $('search').addEventListener('input', render); $('sort').addEventListener('change', render); $('open').addEventListener('click', () => api.tabs.create({ url: api.runtime.getURL('src/main.html') + '?tab=1' }));
if (location.search.includes('tab=1')) document.body.classList.add('tab');
api.storage.onChanged.addListener((changes, area) => { if (area === 'local' && (changes.products || changes.settings || changes.lastUpdated)) load(); });
load();

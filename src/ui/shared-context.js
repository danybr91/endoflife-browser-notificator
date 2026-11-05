const api = globalThis.browser || globalThis.chrome;
const $ = id => document.getElementById(id);
const defaults = { interval: 24, days: 30, notifications: true, scale: 'shared' };
let products = [], settings = defaults, catalog = null, selected = null, editing = null, searchTimer;
const send = async message => { const response = await api.runtime.sendMessage(message); if (response?.error) throw new Error(response.error); return response.result; };
function showMessage(message, error = false) { $('message-text').textContent = message; $('message').className = error ? 'error' : ''; $('message').hidden = !message; }
$('message-close').addEventListener('click', () => { $('message').hidden = true; });
function page(name) { for (const id of ['list', 'form', 'settings']) $(`${id}-page`).hidden = id !== name; $('list-controls').hidden = name !== 'list'; $('back').hidden = name === 'list'; $('add').hidden = name !== 'list'; $('settings').hidden = name !== 'list'; showMessage(''); }
function daysUntil(date) { if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null; const now = new Date(); return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000); }
function node(tag, text, className) { const el = document.createElement(tag); el.textContent = text; if (className) el.className = className; return el; }
function iconButton(icon, title, action) { const button = node('button', ''); button.type = 'button'; button.title = title; button.setAttribute('aria-label', title); const span = node('span', '', `icon ${icon}`); span.setAttribute('aria-hidden', 'true'); button.append(span); button.addEventListener('click', action); return button; }

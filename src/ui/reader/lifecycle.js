function lifecycleScale(items) {
  const ranges = items.map(({ release }) => {
    const start = Date.parse(`${release?.releaseDate}T00:00:00Z`);
    const end = Date.parse(`${release?.eolFrom}T00:00:00Z`);
    const extendedEnd = Date.parse(`${release?.eoesFrom}T00:00:00Z`);
    return { start, end: Number.isFinite(extendedEnd) && extendedEnd > end ? extendedEnd : end, valid: Number.isFinite(start) && Number.isFinite(end) && end > start };
  }).filter(range => range.valid);
  if (!ranges.length) return null;
  const start = Math.min(...ranges.map(range => range.start));
  const end = Math.max(...ranges.map(range => range.end));
  return { start, end: end + (end - start) * 0.05 };
}
function lifecycle(item, status, scale) {
  const release = item.release;
  const start = Date.parse(`${release.releaseDate}T00:00:00Z`);
  const end = Date.parse(`${release.eolFrom}T00:00:00Z`);
  const extendedEnd = Date.parse(`${release.eoesFrom}T00:00:00Z`);
  const activeEnd = Date.parse(`${release.eoasFrom}T00:00:00Z`);
  const today = new Date();
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const extended = release.isEoes !== true && ((Number.isFinite(end) && Number.isFinite(extendedEnd) && now > end && now <= extendedEnd) || (release.isEol === true && release.isEoes === false && !Number.isFinite(extendedEnd)));
  const extendedDays = daysUntil(release.eoesFrom);
  if (extended) {
    status = extendedDays === null ? 'Soporte extendido · fecha de fin desconocida' : extendedDays === 0 ? `Soporte extendido · termina hoy · ${release.eoesFrom}` : `Soporte extendido · termina en ${extendedDays} días · ${release.eoesFrom}`;
  } else if (release.isEol !== true && Number.isFinite(activeEnd) && now > activeEnd && (!Number.isFinite(end) || now <= end)) {
    status = `Soporte de seguridad · ${status}`;
  }

  const container = node('div', '', 'lifecycle');
  const label = node('span', status, 'lifecycle-label');
  container.append(label);
  const finish = Number.isFinite(extendedEnd) && extendedEnd > end ? extendedEnd : end;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    const track = node('div', '', 'lifecycle-track');
    track.setAttribute('role', 'img');
    track.setAttribute('aria-label', `No se puede situar el ciclo por falta de fechas. ${status}`);
    container.append(track);
    return container;
  }

  const warning = Math.max(0, Number(settings.days) || 0) * 86400000;
  const boundaries = [scale.start, start, end, finish, scale.end];
  if (warning) boundaries.push(Math.max(start, end - warning));
  if (warning && finish > end) boundaries.push(Math.max(end, finish - warning));
  if (Number.isFinite(activeEnd) && activeEnd > start && activeEnd < end) boundaries.push(activeEnd);
  const points = [...new Set(boundaries)].sort((a, b) => a - b);
  const track = node('div', '', 'lifecycle-track');
  track.setAttribute('role', 'img');
  track.setAttribute('aria-label', `Ciclo desde ${release.releaseDate} hasta ${finish === extendedEnd ? release.eoesFrom : release.eolFrom}. ${status}`);
  const phaseAt = time => {
    if (time < start || time >= finish) return 'empty';
    if (warning && (time < end ? time >= end - warning : time >= finish - warning)) return 'warning';
    return time >= end ? 'extended' : Number.isFinite(activeEnd) && time >= activeEnd ? 'security' : 'active';
  };
  for (let i = 0; i < points.length - 1; i++) {
    const from = points[i], to = points[i + 1];
    const phase = phaseAt(from);
    const segment = node('span', '', `lifecycle-segment ${phase}`);
    segment.title = { active: 'Soporte activo', security: 'Soporte de seguridad', extended: 'Soporte extendido', warning: 'Zona de aviso', empty: 'Fuera del ciclo' }[phase];
    segment.style.width = `${(to - from) / (scale.end - scale.start) * 100}%`;
    track.append(segment);
  }
  const markerTime = Math.max(scale.start, Math.min(scale.end - 1, now));
  const marker = node('span', '', `lifecycle-marker ${phaseAt(markerTime)}`);
  marker.style.left = `${Math.max(0, Math.min(100, (now - scale.start) / (scale.end - scale.start) * 100))}%`;
  marker.setAttribute('aria-hidden', 'true');
  track.append(marker);
  container.append(track);
  return container;
}

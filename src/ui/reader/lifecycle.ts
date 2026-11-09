import type { EolRelease, Product } from '../../models/product';
import { appState, daysUntil, formatDate, node } from '../shared-context';

export type LifecycleScale = { start: number; end: number };
type CycleDates = { start: number; end: number; extendedEnd: number; activeEnd: number; finish: number };
type LifecyclePhase = 'active' | 'security' | 'extended' | 'warning' | 'empty';

function timestamp(date?: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function cycleDates(release: EolRelease): CycleDates {
  const start = timestamp(release.releaseDate);
  const end = timestamp(release.eolFrom);
  const extendedEnd = timestamp(release.eoesFrom);
  const activeEnd = timestamp(release.eoasFrom);
  const finish = Number.isFinite(extendedEnd) && extendedEnd > end ? extendedEnd : end;
  return { start, end, extendedEnd, activeEnd, finish };
}

function currentDate(): number {
  const today = new Date();
  return Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
}

type SupportPeriod = { name: string; date?: string; phase: LifecyclePhase };

function supportPeriods(release: EolRelease, dates: CycleDates): SupportPeriod[] {
  const hasSecurityPeriod = Number.isFinite(dates.activeEnd) && dates.activeEnd < dates.end;
  const periods: SupportPeriod[] = [
    {
      name: 'Fin de soporte activo',
      date: hasSecurityPeriod ? release.eoasFrom : release.eolFrom,
      phase: 'active'
    }
  ];
  if (hasSecurityPeriod) {
    periods.push({ name: 'Fin de soporte de seguridad', date: release.eolFrom, phase: 'security' });
  }
  if ((Number.isFinite(dates.extendedEnd) && dates.extendedEnd > dates.end) || release.isEoes === true) {
    periods.push({ name: 'Fin de soporte extendido', date: release.eoesFrom, phase: 'extended' });
  }
  return periods;
}

function supportPeriodText(period: SupportPeriod): string {
  if (!period.date) {
    return `${period.name}: fecha desconocida`;
  }
  const days = daysUntil(period.date);
  if (days === null) {
    return `${period.name}: fecha desconocida`;
  }
  const timing = days < 0 ? `hace ${Math.abs(days)} días` : days === 0 ? 'hoy' : `en ${days} días`;
  return `${period.name}: ${timing} · ${formatDate(period.date)}`;
}

function warningPeriod(now: number, dates: CycleDates, warning: number): LifecyclePhase | null {
  if (!warning || now < dates.start || now >= dates.finish) {
    return null;
  }
  if (now < dates.end && now >= dates.end - warning) {
    return Number.isFinite(dates.activeEnd) && dates.activeEnd < dates.end ? 'security' : 'active';
  }
  if (dates.finish > dates.end && now >= dates.finish - warning) {
    return 'extended';
  }
  return null;
}

function periodColor(period: SupportPeriod, warning: LifecyclePhase | null): LifecyclePhase | 'expired' {
  const days = daysUntil(period.date);
  if (days !== null && days < 0) {
    return 'expired';
  }
  return warning === period.phase ? 'warning' : period.phase;
}

export function lifecycleScale(items: Product[]): LifecycleScale | null {
  const ranges = items.map(({ release }) => {
    const dates = release ? cycleDates(release) : null;
    return dates && {
      start: dates.start,
      end: dates.finish,
      valid: Number.isFinite(dates.start) && Number.isFinite(dates.end) && dates.end > dates.start
    };
  }).filter((range) => range?.valid);
  if (!ranges.length) {
    return null;
  }
  const start = Math.min(...ranges.map((range) => range!.start));
  const end = Math.max(...ranges.map((range) => range!.end));
  return { start, end: end + (end - start) * 0.05 };
}

function phaseAt(time: number, dates: CycleDates, warning: number): LifecyclePhase {
  if (time < dates.start || time >= dates.finish) {
    return 'empty';
  }
  if (warning && (time < dates.end ? time >= dates.end - warning : time >= dates.finish - warning)) {
    return 'warning';
  }
  if (time >= dates.end) {
    return 'extended';
  }
  return Number.isFinite(dates.activeEnd) && time >= dates.activeEnd ? 'security' : 'active';
}

function createTrack(release: EolRelease, summary: string, dates: CycleDates): HTMLDivElement {
  const track = node('div', '', 'lifecycle-track') as HTMLDivElement;
  track.setAttribute('role', 'img');
  const finishDate = dates.finish === dates.extendedEnd ? release.eoesFrom : release.eolFrom;
  track.setAttribute('aria-label', `Ciclo desde ${formatDate(release.releaseDate!)} hasta ${formatDate(finishDate!)}. ${summary}`);
  return track;
}

function boundaries(dates: CycleDates, scale: LifecycleScale, warning: number): number[] {
  const points = [scale.start, dates.start, dates.end, dates.finish, scale.end];
  if (warning) {
    points.push(Math.max(dates.start, dates.end - warning));
  }
  if (warning && dates.finish > dates.end) {
    points.push(Math.max(dates.end, dates.finish - warning));
  }
  if (Number.isFinite(dates.activeEnd) && dates.activeEnd > dates.start && dates.activeEnd < dates.end) {
    points.push(dates.activeEnd);
  }
  return [...new Set(points)].sort((a, b) => a - b);
}

function appendSegments(track: HTMLElement, points: number[], dates: CycleDates, scale: LifecycleScale, warning: number): void {
  const titles: Record<LifecyclePhase, string> = {
    active: 'Soporte activo',
    security: 'Soporte de seguridad',
    extended: 'Soporte extendido',
    warning: 'Zona de aviso',
    empty: 'Fuera del ciclo'
  };
  for (let index = 0; index < points.length - 1; index++) {
    const from = points[index];
    const to = points[index + 1];
    const phase = phaseAt(from, dates, warning);
    const outsidePhase = phase === 'empty' ? (from < dates.start ? 'empty-before' : 'empty-after') : phase;
    const segment = node('span', '', `lifecycle-segment ${outsidePhase}`);
    segment.title = titles[phase];
    segment.style.width = `${(to - from) / (scale.end - scale.start) * 100}%`;
    track.append(segment);
  }
}

function appendMarker(track: HTMLElement, summary: string, dates: CycleDates, scale: LifecycleScale, warning: number, now: number): void {
  const markerTime = Math.max(scale.start, Math.min(scale.end - 1, now));
  const phase = phaseAt(markerTime, dates, warning);
  const outsidePhase = phase === 'empty' ? (markerTime < dates.start ? 'empty-before' : 'empty-after') : phase;
  const marker = node('span', '', `lifecycle-marker ${outsidePhase}`);
  marker.style.left = `${Math.max(0, Math.min(100, (now - scale.start) / (scale.end - scale.start) * 100))}%`;
  marker.title = summary;
  marker.setAttribute('aria-hidden', 'true');
  track.append(marker);
}

export function lifecycle(item: Product, scale: LifecycleScale): HTMLElement {
  const release = item.release!;
  const dates = cycleDates(release);
  const now = currentDate();
  const warning = Math.max(0, Number(appState.settings.days) || 0) * 86400000;
  const activeWarningPeriod = warningPeriod(now, dates, warning);
  const periods = supportPeriods(release, dates).map((period) => ({
    ...period,
    text: supportPeriodText(period),
    color: periodColor(period, activeWarningPeriod)
  }));
  const summary = periods.map((period) => period.text).join('\n');
  const container = node('div', '', 'lifecycle');
  if (daysUntil(release.releaseDate) !== null) {
    container.append(node('div', `Lanzamiento: ${formatDate(release.releaseDate!)}`, 'meta'));
  }
  for (const period of periods) {
    container.append(node('div', period.text, `lifecycle-label ${period.color}`));
  }

  if (!Number.isFinite(dates.start) || !Number.isFinite(dates.end) || dates.end <= dates.start) {
    const track = node('div', '', 'lifecycle-track');
    track.setAttribute('role', 'img');
    track.setAttribute('aria-label', `No se puede situar el ciclo por falta de fechas. ${summary}`);
    container.append(track);
    return container;
  }

  const points = boundaries(dates, scale, warning);
  const track = createTrack(release, summary, dates);
  appendSegments(track, points, dates, scale, warning);
  appendMarker(track, summary, dates, scale, warning, now);
  container.append(track);
  return container;
}

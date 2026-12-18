import { getLanguage, translate } from '../i18n';

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const decimal = getLanguage() === 'en' ? '.' : ',';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes > 10 * 1024 * 1024 ? 0 : 1).replace('.', decimal)} MB`;
}

export function formatDimensions(width: number, height: number): string {
  if (!width || !height) return translate(getLanguage(), 'misc.originalSize');
  return `${width} × ${height} px`;
}

export function formatDate(timestamp: number): string {
  const locale = getLanguage() === 'en' ? 'en-US' : 'de-DE';
  try {
    return new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' }).format(timestamp);
  } catch {
    return new Date(timestamp).toLocaleDateString(locale);
  }
}

export function formatRelative(timestamp: number): string {
  const language = getLanguage();
  const tr = (key: string, vars?: Record<string, string | number>) => translate(language, key, vars);
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return tr('misc.relativeNow');
  if (minutes < 60) return tr('misc.relativeMinutes', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return tr('misc.relativeHours', { n: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return tr('misc.relativeYesterday');
  if (days < 7) return tr('misc.relativeDays', { n: days });
  return tr('misc.relativeOn', { date: formatDate(timestamp) });
}

export function isEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

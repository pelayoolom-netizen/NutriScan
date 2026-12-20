import type { Language } from '../models/types';

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return toDateKey(d);
}

export function getRecentDateKeys(anchorDateKey: string, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(shiftDateKey(anchorDateKey, -i));
  }
  return keys;
}

export function formatLongDate(dateKey: string, language: Language): string {
  const date = parseDateKey(dateKey);
  const locale = language === 'en' ? 'en-US' : 'es-ES';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export function formatShortWeekday(dateKey: string, language: Language): string {
  const date = parseDateKey(dateKey);
  const locale = language === 'en' ? 'en-US' : 'es-ES';
  const raw = new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(date);
  return raw.toUpperCase();
}

export function formatWeekdayDay(dateKey: string, language: Language): string {
  const date = parseDateKey(dateKey);
  const locale = language === 'en' ? 'en-US' : 'es-ES';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatTime(ms: number, language: Language): string {
  const locale = language === 'en' ? 'en-US' : 'es-ES';
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function isToday(dateKey: string): boolean {
  return dateKey === toDateKey();
}

export function getGreetingKey(date: Date = new Date()): 'morning' | 'afternoon' | 'evening' {
  const h = date.getHours();
  if (h < 12) return 'morning';
  if (h < 20) return 'afternoon';
  return 'evening';
}

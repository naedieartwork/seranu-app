import { IndonesianCity } from '../types/islamic';

const SEEN_ARTIKEL_KEY = 'seranu_seen_artikel_ids_v1';
const SEEN_MAJELIS_KEY = 'seranu_seen_majelis_ids_v1';

function readSeenIds(storageKey: string): string[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSeenIds(storageKey: string, ids: string[]): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function hasUnreadArtikelContent(articleIds: string[] = []): boolean {
  if (articleIds.length === 0) return false;
  const seen = new Set(readSeenIds(SEEN_ARTIKEL_KEY));
  return articleIds.some(id => !seen.has(id));
}

export function markAllArtikelSeen(articleIds: string[] = []): void {
  if (articleIds.length === 0) return;
  const existing = readSeenIds(SEEN_ARTIKEL_KEY);
  writeSeenIds(SEEN_ARTIKEL_KEY, [...existing, ...articleIds]);
}

export function hasUnreadMajelisContent(
  _city: IndonesianCity,
  eventIds: string[] = []
): boolean {
  if (eventIds.length === 0) return false;
  const seen = new Set(readSeenIds(SEEN_MAJELIS_KEY));
  return eventIds.some(id => !seen.has(id));
}

export function markAllMajelisSeenForCity(
  _city: IndonesianCity,
  eventIds: string[] = []
): void {
  if (eventIds.length === 0) return;
  const existing = readSeenIds(SEEN_MAJELIS_KEY);
  writeSeenIds(SEEN_MAJELIS_KEY, [...existing, ...eventIds]);
}

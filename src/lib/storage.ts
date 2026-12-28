import type { PileSession } from '../types';

const STORAGE_KEY = 'clearpile_sessions_v1';
const MAX_SAVED_SESSIONS = 12;

export function loadSessions(): PileSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as PileSession[];
  } catch {
    return [];
  }
}

export function saveSessions(sessions: PileSession[]): void {
  const trimmed = sessions.slice(0, MAX_SAVED_SESSIONS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // If localStorage quota is tight, drop oldest sessions until it fits.
    let working = trimmed.slice(0, Math.max(1, trimmed.length - 1));
    while (working.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(working));
        return;
      } catch {
        working = working.slice(0, working.length - 1);
      }
    }
  }
}

export function upsertSession(session: PileSession): PileSession[] {
  const existing = loadSessions();
  const next = [session, ...existing.filter((s) => s.id !== session.id)].slice(
    0,
    MAX_SAVED_SESSIONS,
  );
  saveSessions(next);
  return next;
}

export function deleteSessionById(id: string): PileSession[] {
  const existing = loadSessions();
  const next = existing.filter((s) => s.id !== id);
  saveSessions(next);
  return next;
}

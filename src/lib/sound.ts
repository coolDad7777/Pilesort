/**
 * Plays a gentle, non-startling marimba-like tone when a timer finishes or step completes.
 * Silently no-ops if Web Audio is unavailable or blocked.
 */
export function playGentleChime(kind: 'done' | 'timer' = 'done'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = kind === 'timer' ? [523.25, 659.25] : [440, 554.37];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.12 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.6);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore audio errors silently
  }
}

export function formatSeconds(sec: number): string {
  const clamped = Math.max(0, Math.round(sec));
  if (clamped < 60) return `${clamped}s`;
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

export function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

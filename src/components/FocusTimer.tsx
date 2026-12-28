import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { formatClock, playGentleChime } from '../lib/sound';

interface FocusTimerProps {
  defaultSeconds: number;
  resetKey: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const FocusTimer: React.FC<FocusTimerProps> = ({
  defaultSeconds,
  resetKey,
  soundEnabled,
  onToggleSound,
}) => {
  const [duration, setDuration] = useState(Math.max(30, defaultSeconds));
  const [remaining, setRemaining] = useState(Math.max(30, defaultSeconds));
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const initial = Math.max(30, defaultSeconds);
    setDuration(initial);
    setRemaining(initial);
    setRunning(false);
  }, [resetKey, defaultSeconds]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (soundEnabled) playGentleChime('timer');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, soundEnabled]);

  const progress = duration > 0 ? (duration - remaining) / duration : 0;
  const presets = [
    { label: 'Step', sec: Math.max(30, defaultSeconds) },
    { label: '2m', sec: 120 },
    { label: '5m', sec: 300 },
  ];

  const handleSelectPreset = (sec: number) => {
    setRunning(false);
    setDuration(sec);
    setRemaining(sec);
  };

  return (
    <div className="bg-[#F6F7F6] rounded-xl border border-[#DDE2DE] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-mono text-2xl font-medium tracking-tight text-[#18201C] tabular-nums">
            {formatClock(remaining)}
          </span>
          {remaining === 0 && (
            <span className="text-xs font-medium text-[#1E5C4F]">
              Time is up — pausing here counts.
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (remaining === 0) setRemaining(duration);
              setRunning((r) => !r);
            }}
            className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-[#18201C] bg-white border border-[#DDE2DE] hover:border-[#8D9D94] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{running ? 'Pause' : remaining === 0 ? 'Restart' : 'Start Timer'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setRemaining(duration);
            }}
            aria-label="Reset timer"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4D5953] hover:text-[#18201C] hover:bg-white border border-transparent hover:border-[#DDE2DE] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute gentle chimes' : 'Enable gentle chimes'}
            title={soundEnabled ? 'Gentle chimes on' : 'Gentle chimes off'}
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#4D5953] hover:text-[#18201C] hover:bg-white border border-transparent hover:border-[#DDE2DE] transition-colors cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Subtle linear progress track */}
      <div className="w-full h-1 bg-[#DDE2DE] rounded-full overflow-hidden mt-3">
        <div
          className="h-full bg-[#1E5C4F] transition-all duration-500 ease-linear"
          style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
        />
      </div>

      {/* Quick timer presets */}
      <div className="flex items-center gap-4 mt-2.5 text-xs text-[#65716B]">
        <span>Set timer:</span>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => handleSelectPreset(p.sec)}
            className={`cursor-pointer hover:text-[#18201C] transition-colors tabular-nums ${
              duration === p.sec ? 'font-medium text-[#1E5C4F] underline underline-offset-4' : ''
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { ArrowRight, FolderOpen, Trash2 } from 'lucide-react';
import type { PileSession } from '../types';

interface SavedPilesViewProps {
  sessions: PileSession[];
  onResume: (sessionId: string) => void;
  onDelete: (sessionId: string) => void;
  onStartNew: () => void;
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const SavedPilesView: React.FC<SavedPilesViewProps> = ({
  sessions,
  onResume,
  onDelete,
  onStartNew,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (sessions.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-6 lg:px-8 py-16 text-center animate-gentle-in">
        <div className="w-12 h-12 rounded-xl bg-[#EFF2F0] text-[#4D5953] flex items-center justify-center mx-auto mb-5">
          <FolderOpen className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18201C] tracking-tight">
          No saved piles yet
        </h1>
        <p className="text-[15px] text-[#4D5953] mt-3 max-w-md mx-auto leading-relaxed">
          When you scan a pile, your steps and progress save automatically on this device so you can pause anytime and come back later.
        </p>
        <button
          type="button"
          onClick={onStartNew}
          className="mt-7 min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] rounded-lg transition-colors cursor-pointer"
        >
          Scan Your First Pile
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-10 sm:py-12 animate-gentle-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#DDE2DE]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#18201C] tracking-tight">
            My Piles
          </h1>
          <p className="text-sm text-[#65716B] mt-1">
            Saved on this device · Pick up right where you stopped.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#18201C] bg-white border border-[#DDE2DE] hover:border-[#C5CEC8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Scan Another Pile
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
        {sessions.map((session) => {
          const total = session.steps.length;
          const done = session.steps.filter((s) => s.status === 'done').length;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          const isConfirming = confirmDeleteId === session.id;

          return (
            <article
              key={session.id}
              className="bg-white rounded-xl border border-[#DDE2DE] overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => onResume(session.id)}
                className="relative aspect-[4/3] w-full bg-[#EFF2F0] overflow-hidden cursor-pointer group text-left"
              >
                <img
                  src={session.imageDataUrl}
                  alt={session.analysis.pileTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 ease-calm group-hover:scale-[1.02]"
                />
              </button>

              <div className="p-5 flex-1 flex flex-col">
                <h2 className="font-display text-lg font-semibold text-[#18201C] leading-snug">
                  {session.analysis.pileTitle}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#65716B] mt-1.5 tabular-nums">
                  <span>
                    {total > 0 ? `${done} of ${total} steps done` : `${session.analysis.items.length} items scanned`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeDate(session.updatedAt)}</span>
                </div>

                {total > 0 && (
                  <div className="w-full h-1.5 bg-[#EFF2F0] rounded-full overflow-hidden mt-4">
                    <div
                      className="h-full bg-[#1E5C4F] transition-all duration-300 ease-calm"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}

                <div className="mt-5 pt-4 border-t border-[#EFF2F0] flex items-center justify-between gap-3">
                  {isConfirming ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#A6362B] font-medium">Remove this pile?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(session.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 font-medium text-white bg-[#A6362B] hover:bg-[#8E2B22] rounded-md cursor-pointer"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 font-medium text-[#4D5953] hover:text-[#18201C] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onResume(session.id)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-[#1E5C4F] hover:text-[#16473D] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>{done === total && total > 0 ? 'Review Plan' : 'Resume'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(session.id)}
                        aria-label={`Delete ${session.analysis.pileTitle}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#65716B] hover:text-[#A6362B] hover:bg-[#FBEFEE] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
};

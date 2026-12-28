import React from 'react';

export type AppView = 'capture' | 'workspace' | 'history';

interface HeaderProps {
  currentView: AppView;
  hasActiveSession: boolean;
  savedCount: number;
  onNavigate: (view: AppView) => void;
  onStartNewScan: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  hasActiveSession,
  savedCount,
  onNavigate,
  onStartNewScan,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-[#F6F7F6]/90 backdrop-blur-md border-b border-[#DDE2DE]">
      <div className="max-w-6xl mx-auto h-full px-5 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('capture')}
          className="font-display text-xl font-bold tracking-tight text-[#18201C] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#1E5C4F] transition-colors"
        >
          Clearpile
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden sm:flex items-center gap-7 text-sm font-medium text-[#4D5953]">
          <button
            type="button"
            onClick={() => onNavigate('capture')}
            className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#18201C] ${
              currentView === 'capture'
                ? 'text-[#18201C] after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-[1.5px] after:bg-[#1E5C4F]'
                : ''
            }`}
          >
            New Scan
          </button>
          {hasActiveSession && (
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#18201C] ${
                currentView === 'workspace'
                  ? 'text-[#18201C] after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-[1.5px] after:bg-[#1E5C4F]'
                  : ''
              }`}
            >
              Current Plan
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-[#18201C] ${
              currentView === 'history'
                ? 'text-[#18201C] after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-[1.5px] after:bg-[#1E5C4F]'
                : ''
            }`}
          >
            {savedCount > 0 ? `My Piles (${savedCount})` : 'My Piles'}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartNewScan}
            className="min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Scan a Pile
          </button>
        </div>
      </div>
    </header>
  );
};

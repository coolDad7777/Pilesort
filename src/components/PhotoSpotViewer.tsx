import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { DetectedItem, SpotRegion } from '../types';

interface PhotoSpotViewerProps {
  src: string;
  alt: string;
  /** Highlighted single spot (e.g., for the active step in Focus Mode) */
  activeSpot?: SpotRegion;
  activeLabel?: string;
  /** Optional interactive pins for all detected items (used in Items & Categories view) */
  items?: DetectedItem[];
  highlightedItemIds?: string[];
  onSelectItem?: (itemId: string) => void;
  showAllPins?: boolean;
  className?: string;
}

export const PhotoSpotViewer: React.FC<PhotoSpotViewerProps> = ({
  src,
  alt,
  activeSpot,
  activeLabel,
  items,
  highlightedItemIds = [],
  onSelectItem,
  showAllPins = false,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const highlightSet = new Set(highlightedItemIds);

  return (
    <div
      className={`relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#E9EDE9] border border-[#DDE2DE] ${className}`}
    >
      {imgError ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#65716B]">
          <ImageOff className="w-8 h-8 mb-2 opacity-60" />
          <p className="text-sm font-medium text-[#4D5953]">Photo preview unavailable</p>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover select-none"
        />
      )}

      {/* Single focused region ring for Focus Mode */}
      {!imgError && activeSpot && !showAllPins && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-white shadow-[0_0_0_2px_rgba(30,92,79,0.9),0_8px_28px_rgba(24,32,28,0.28)] bg-[#1E5C4F]/10 transition-all duration-300 ease-calm"
          style={{
            left: `${activeSpot.x}%`,
            top: `${activeSpot.y}%`,
            width: `${Math.max(14, Math.min(44, activeSpot.w ?? 20))}%`,
            height: `${Math.max(14, Math.min(44, activeSpot.h ?? 20))}%`,
          }}
        >
          {activeLabel && (
            <span className="absolute -top-7 left-1/2 -translate-x-1/2 max-w-[180px] truncate px-2.5 py-0.5 text-[11px] font-medium bg-[#18201C]/88 text-white rounded-md whitespace-nowrap">
              {activeLabel}
            </span>
          )}
        </div>
      )}

      {/* Numbered pins for all detected items in Items & Categories view */}
      {!imgError && showAllPins && items && (
        <div className="absolute inset-0">
          {items.map((item, idx) => {
            if (!item.spot) return null;
            const isHighlighted = highlightSet.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem?.(item.id)}
                title={`${idx + 1}. ${item.name} (${item.locationHint})`}
                aria-label={`Locate ${item.name}`}
                style={{
                  left: `${item.spot.x}%`,
                  top: `${item.spot.y}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full font-mono text-xs font-medium tabular-nums flex items-center justify-center transition-all duration-150 cursor-pointer border ${
                  isHighlighted
                    ? 'bg-[#1E5C4F] text-white border-white scale-115 shadow-[0_4px_14px_rgba(24,32,28,0.35)] z-20'
                    : item.included
                      ? 'bg-white/95 text-[#18201C] border-[#18201C]/20 shadow-[0_2px_8px_rgba(24,32,28,0.2)] hover:scale-110 hover:bg-[#1E5C4F] hover:text-white z-10'
                      : 'bg-white/60 text-[#65716B] border-[#18201C]/10 opacity-60 z-0'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

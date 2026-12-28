import React, { useMemo, useState } from 'react';
import { Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type {
  BreakdownGranularity,
  DeclutterGoal,
  DetectedItem,
  PileAnalysis,
  PilePreferences,
  SortingCategory,
} from '../types';
import { PhotoSpotViewer } from './PhotoSpotViewer';

interface ItemsStudioProps {
  imageDataUrl: string;
  analysis: PileAnalysis;
  preferences: PilePreferences;
  rebuilding: boolean;
  hasExistingSteps: boolean;
  error: string | null;
  onUpdateAnalysis: (next: PileAnalysis) => void;
  onUpdatePreferences: (next: PilePreferences) => void;
  onRebuildSteps: () => void;
}

export const ItemsStudio: React.FC<ItemsStudioProps> = ({
  imageDataUrl,
  analysis,
  preferences,
  rebuilding,
  hasExistingSteps,
  error,
  onUpdateAnalysis,
  onUpdatePreferences,
  onRebuildSteps,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('1 item');
  const [newItemCategory, setNewItemCategory] = useState(
    analysis.categories[0]?.id || '',
  );

  const includedCount = analysis.items.filter((i) => i.included).length;

  const grouped = useMemo(() => {
    const map = new Map<string, Array<{ item: DetectedItem; globalIndex: number }>>();
    for (const cat of analysis.categories) {
      map.set(cat.id, []);
    }
    analysis.items.forEach((item, idx) => {
      const list = map.get(item.categoryId);
      if (list) {
        list.push({ item, globalIndex: idx + 1 });
      } else {
        const firstId = analysis.categories[0]?.id;
        if (firstId) {
          map.get(firstId)?.push({ item, globalIndex: idx + 1 });
        }
      }
    });
    return map;
  }, [analysis.categories, analysis.items]);

  const handleToggleItem = (itemId: string) => {
    onUpdateAnalysis({
      ...analysis,
      items: analysis.items.map((item) =>
        item.id === itemId ? { ...item, included: !item.included } : item,
      ),
    });
  };

  const handleChangeCategory = (itemId: string, categoryId: string) => {
    onUpdateAnalysis({
      ...analysis,
      items: analysis.items.map((item) =>
        item.id === itemId ? { ...item, categoryId } : item,
      ),
    });
  };

  const handleRemoveItem = (itemId: string) => {
    onUpdateAnalysis({
      ...analysis,
      items: analysis.items.filter((item) => item.id !== itemId),
    });
    if (selectedItemId === itemId) setSelectedItemId(null);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newItemName.trim();
    if (!trimmed) return;
    const targetCat = newItemCategory || analysis.categories[0]?.id;
    if (!targetCat) return;

    const added: DetectedItem = {
      id: `item-custom-${Date.now().toString(36)}`,
      name: trimmed,
      quantity: newItemQty.trim() || '1 item',
      locationHint: 'added manually',
      categoryId: targetCat,
      included: true,
    };

    onUpdateAnalysis({
      ...analysis,
      items: [...analysis.items, added],
    });
    setNewItemName('');
    setNewItemQty('1 item');
  };

  const getCategoryBinText = (cat: SortingCategory) => `${cat.binSuggestion} · ${cat.stagingAction}`;

  const goalOptions: Array<{ value: DeclutterGoal; label: string }> = [
    { value: 'clear-surface', label: 'Clear surface' },
    { value: 'sort-categories', label: 'Sort into bins' },
    { value: 'full-reset', label: 'Full reset' },
  ];

  const granularityOptions: Array<{ value: BreakdownGranularity; label: string }> = [
    { value: 'single-item', label: 'One item at a time' },
    { value: 'tiny-zone', label: 'Tiny zones' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-gentle-in">
      {/* Left column: Interactive pinned photo + breakdown controls */}
      <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
        <PhotoSpotViewer
          src={imageDataUrl}
          alt={analysis.pileTitle}
          items={analysis.items}
          showAllPins
          highlightedItemIds={selectedItemId ? [selectedItemId] : []}
          onSelectItem={(id) => {
            setSelectedItemId((prev) => (prev === id ? null : id));
            const el = document.getElementById(`detected-item-${id}`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }}
        />
        <p className="text-xs text-[#65716B] leading-relaxed">
          Tap a numbered pin on the photo to highlight that item in the list. Uncheck anything you want to leave alone today.
        </p>

        {/* Task Breakdown Engine Settings */}
        <div className="bg-white rounded-xl border border-[#DDE2DE] p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#18201C]">
              Breakdown settings
            </h3>
            <p className="text-xs text-[#65716B] mt-0.5 tabular-nums">
              {includedCount} of {analysis.items.length} items selected across {analysis.categories.length} groups
            </p>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#4D5953] mb-1.5">
              Step size
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFF2F0] rounded-lg">
              {granularityOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={rebuilding}
                  onClick={() =>
                    onUpdatePreferences({ ...preferences, granularity: opt.value })
                  }
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    preferences.granularity === opt.value
                      ? 'bg-white text-[#18201C] shadow-[0_1px_2px_rgba(24,32,28,0.08)]'
                      : 'text-[#4D5953] hover:text-[#18201C]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#4D5953] mb-1.5">
              Goal
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFF2F0] rounded-lg">
              {goalOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={rebuilding}
                  onClick={() =>
                    onUpdatePreferences({ ...preferences, goal: opt.value })
                  }
                  className={`min-h-[36px] px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    preferences.goal === opt.value
                      ? 'bg-white text-[#18201C] shadow-[0_1px_2px_rgba(24,32,28,0.08)]'
                      : 'text-[#4D5953] hover:text-[#18201C]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#A6362B] bg-[#FBEFEE] border border-[#EBCBC7] rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={rebuilding || includedCount === 0}
            onClick={onRebuildSteps}
            className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] disabled:opacity-50 rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {rebuilding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            <span>
              {rebuilding
                ? 'Generating steps…'
                : hasExistingSteps
                  ? 'Rebuild Checklist'
                  : 'Generate Step-by-Step Checklist'}
            </span>
          </button>
        </div>
      </div>

      {/* Right column: Categorized items list + manual add */}
      <div className="lg:col-span-7 space-y-6">
        <div className="pb-4 border-b border-[#DDE2DE]">
          <h2 className="font-display text-xl font-semibold text-[#18201C]">
            Detected items by sorting category
          </h2>
          <p className="text-sm text-[#4D5953] mt-1 leading-relaxed">
            {analysis.sceneSummary}
          </p>
        </div>

        <div className="space-y-6">
          {analysis.categories.map((cat) => {
            const entries = grouped.get(cat.id) || [];
            return (
              <section key={cat.id} className="bg-white rounded-xl border border-[#DDE2DE] overflow-hidden">
                <div className="px-5 py-4 bg-[#F9FAF9] border-b border-[#DDE2DE] flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs text-[#65716B] tabular-nums">
                        {String(cat.priority).padStart(2, '0')}
                      </span>
                      <h3 className="font-display text-base font-semibold text-[#18201C]">
                        {cat.name}
                      </h3>
                    </div>
                    <p className="text-xs text-[#65716B] mt-1">
                      {getCategoryBinText(cat)}
                    </p>
                  </div>
                  <span className="text-xs text-[#65716B] tabular-nums">
                    {entries.length} {entries.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {entries.length === 0 ? (
                  <p className="px-5 py-4 text-xs text-[#65716B]">
                    No items currently assigned to this group.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EFF2F0]">
                    {entries.map(({ item, globalIndex }) => {
                      const isSelected = selectedItemId === item.id;
                      return (
                        <li
                          key={item.id}
                          id={`detected-item-${item.id}`}
                          onClick={() => setSelectedItemId(item.id)}
                          className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                            isSelected ? 'bg-[#E8F1EE]/60' : 'hover:bg-[#F9FAF9]'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.included}
                              onChange={() => handleToggleItem(item.id)}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Include ${item.name}`}
                              className="mt-1 w-4 h-4 accent-[#1E5C4F] cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2">
                                <span className="font-mono text-xs text-[#65716B] tabular-nums shrink-0">
                                  #{globalIndex}
                                </span>
                                <p
                                  className={`text-sm font-medium ${
                                    item.included
                                      ? 'text-[#18201C]'
                                      : 'text-[#7B8680] line-through'
                                  }`}
                                >
                                  {item.name}
                                </p>
                              </div>
                              <p className="text-xs text-[#65716B] mt-0.5">
                                {item.quantity} · {item.locationHint}
                              </p>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              aria-label={`Category for ${item.name}`}
                              value={item.categoryId}
                              onChange={(e) => handleChangeCategory(item.id, e.target.value)}
                              className="min-h-[36px] px-2.5 py-1 text-xs bg-[#F6F7F6] border border-[#DDE2DE] rounded-md text-[#18201C] cursor-pointer"
                            >
                              {analysis.categories.map((option) => (
                                <option key={option.id} value={option.id}>
                                  {option.name}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-[#65716B] hover:text-[#A6362B] hover:bg-[#FBEFEE] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>

        {/* Add missed item */}
        <form
          onSubmit={handleAddItem}
          className="bg-white rounded-xl border border-[#DDE2DE] p-5 space-y-3"
        >
          <h3 className="font-display text-sm font-semibold text-[#18201C]">
            Did the scan miss something?
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Item name (e.g. Receipt under mug)"
              className="sm:col-span-5 min-h-[40px] px-3 py-1.5 text-sm bg-[#F6F7F6] border border-[#DDE2DE] rounded-lg text-[#18201C] placeholder:text-[#7B8680] focus:bg-white"
            />
            <input
              type="text"
              value={newItemQty}
              onChange={(e) => setNewItemQty(e.target.value)}
              placeholder="Count"
              className="sm:col-span-2 min-h-[40px] px-3 py-1.5 text-sm bg-[#F6F7F6] border border-[#DDE2DE] rounded-lg text-[#18201C] focus:bg-white"
            />
            <select
              value={newItemCategory || analysis.categories[0]?.id || ''}
              onChange={(e) => setNewItemCategory(e.target.value)}
              aria-label="Category for new item"
              className="sm:col-span-3 min-h-[40px] px-2.5 py-1.5 text-sm bg-[#F6F7F6] border border-[#DDE2DE] rounded-lg text-[#18201C]"
            >
              {analysis.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!newItemName.trim()}
              className="sm:col-span-2 min-h-[40px] px-3 py-1.5 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] disabled:opacity-40 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

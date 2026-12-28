import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  ListChecks,
  Loader2,
  Minimize2,
  RotateCcw,
  SkipForward,
  Target,
} from 'lucide-react';
import type {
  MicroStep,
  PileAnalysis,
  PilePreferences,
  PileSession,
  SortingCategory,
} from '../types';
import { formatSeconds, playGentleChime } from '../lib/sound';
import { FocusTimer } from './FocusTimer';
import { ItemsStudio } from './ItemsStudio';
import { PhotoSpotViewer } from './PhotoSpotViewer';

export type WorkspaceTab = 'focus' | 'checklist' | 'items';

interface WorkspaceViewProps {
  session: PileSession;
  activeTab: WorkspaceTab;
  soundEnabled: boolean;
  rebuildingSteps: boolean;
  rebuildError: string | null;
  shrinkingStepId: string | null;
  shrinkError: string | null;
  onChangeTab: (tab: WorkspaceTab) => void;
  onToggleSound: () => void;
  onUpdateStepStatus: (stepId: string, status: MicroStep['status'], advance?: boolean) => void;
  onToggleSubStep: (stepId: string, subStepId: string) => void;
  onSelectActiveStep: (stepId: string) => void;
  onShrinkStep: (stepId: string) => void;
  onUpdateAnalysis: (next: PileAnalysis) => void;
  onUpdatePreferences: (next: PilePreferences) => void;
  onRebuildSteps: () => void;
  onResetProgress: () => void;
  onScanNew: () => void;
}

const PHASE_ORDER: Array<MicroStep['phase']> = ['Prep', 'Quick Clear', 'Sort', 'Finish'];

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  session,
  activeTab,
  soundEnabled,
  rebuildingSteps,
  rebuildError,
  shrinkingStepId,
  shrinkError,
  onChangeTab,
  onToggleSound,
  onUpdateStepStatus,
  onToggleSubStep,
  onSelectActiveStep,
  onShrinkStep,
  onUpdateAnalysis,
  onUpdatePreferences,
  onRebuildSteps,
  onResetProgress,
  onScanNew,
}) => {
  const [checklistFilter, setChecklistFilter] = useState<'all' | 'todo' | 'done' | 'skipped'>('all');
  const [binsOpen, setBinsOpen] = useState(false);

  const categoryById = useMemo(() => {
    const map = new Map<string, SortingCategory>();
    session.analysis.categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [session.analysis.categories]);

  const totalSteps = session.steps.length;
  const doneCount = session.steps.filter((s) => s.status === 'done').length;
  const skippedCount = session.steps.filter((s) => s.status === 'skipped').length;
  const remainingCount = totalSteps - doneCount - skippedCount;
  const progressPct = totalSteps > 0 ? Math.round((doneCount / totalSteps) * 100) : 0;

  const activeStepIndex = useMemo(() => {
    if (totalSteps === 0) return -1;
    if (session.activeStepId) {
      const idx = session.steps.findIndex((s) => s.id === session.activeStepId);
      if (idx !== -1) return idx;
    }
    const firstTodo = session.steps.findIndex((s) => s.status === 'todo');
    return firstTodo !== -1 ? firstTodo : 0;
  }, [session.activeStepId, session.steps, totalSteps]);

  const activeStep = activeStepIndex >= 0 ? session.steps[activeStepIndex] : null;
  const activeCategory = activeStep ? categoryById.get(activeStep.categoryId) : undefined;
  const allResolved = totalSteps > 0 && remainingCount === 0;

  const handleMarkDone = (stepId: string, advance: boolean) => {
    if (soundEnabled) playGentleChime('done');
    onUpdateStepStatus(stepId, 'done', advance);
  };

  const handleRevisitSkipped = () => {
    const firstSkipped = session.steps.find((s) => s.status === 'skipped');
    if (firstSkipped) {
      onUpdateStepStatus(firstSkipped.id, 'todo', false);
      onSelectActiveStep(firstSkipped.id);
      onChangeTab('focus');
    }
  };

  const filteredSteps = useMemo(() => {
    return session.steps
      .map((step, index) => ({ step, index }))
      .filter(({ step }) => {
        if (checklistFilter === 'all') return true;
        return step.status === checklistFilter;
      });
  }, [session.steps, checklistFilter]);

  const groupedByPhase = useMemo(() => {
    const map = new Map<MicroStep['phase'], Array<{ step: MicroStep; index: number }>>();
    for (const p of PHASE_ORDER) map.set(p, []);
    filteredSteps.forEach((entry) => {
      const bucket = map.get(entry.step.phase) || [];
      bucket.push(entry);
      map.set(entry.step.phase, bucket);
    });
    return map;
  }, [filteredSteps]);

  const tabs: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: 'focus', label: 'Focus', icon: <Target className="w-4 h-4" /> },
    {
      id: 'checklist',
      label: `Checklist (${totalSteps})`,
      icon: <ListChecks className="w-4 h-4" />,
    },
    {
      id: 'items',
      label: `Items & Bins (${session.analysis.items.length})`,
      icon: <Layers className="w-4 h-4" />,
    },
  ];

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Workspace Title & Progress Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#DDE2DE]">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18201C] tracking-tight">
            {session.analysis.pileTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#65716B] mt-1.5 tabular-nums">
            <span>{session.analysis.items.length} items detected</span>
            <span aria-hidden="true">·</span>
            <span>{session.analysis.categories.length} groups</span>
            <span aria-hidden="true">·</span>
            <span>~{session.analysis.estimatedTotalMinutes} min total</span>
            {totalSteps > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#1E5C4F]">
                  {doneCount} of {totalSteps} done
                </span>
              </>
            )}
          </div>
        </div>

        {/* Workspace segmented switcher */}
        <div
          role="tablist"
          aria-label="Plan view"
          className="flex items-center gap-1 p-1 bg-[#EFF2F0] rounded-lg self-start md:self-auto"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-[#18201C] shadow-[0_1px_2px_rgba(24,32,28,0.08)]'
                  : 'text-[#4D5953] hover:text-[#18201C]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Subtle overall progress bar */}
      {totalSteps > 0 && (
        <div className="w-full h-1 bg-[#E5E9E6] overflow-hidden">
          <div
            className="h-full bg-[#1E5C4F] transition-all duration-300 ease-calm"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Collapsible Staging Bins Guide */}
      <div className="mt-5 mb-7">
        <button
          type="button"
          onClick={() => setBinsOpen((prev) => !prev)}
          className="min-h-[36px] text-xs font-medium text-[#4D5953] hover:text-[#18201C] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          {binsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>
            {binsOpen
              ? 'Hide sorting bins guide'
              : `Sorting bins to grab first (${session.analysis.categories.length} spots)`}
          </span>
        </button>

        {binsOpen && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 animate-gentle-in">
            {session.analysis.categories.map((cat) => (
              <div
                key={cat.id}
                className="bg-white rounded-xl border border-[#DDE2DE] p-4"
              >
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xs text-[#65716B] tabular-nums">
                    {String(cat.priority).padStart(2, '0')}
                  </span>
                  <h3 className="font-display text-sm font-semibold text-[#18201C]">
                    {cat.name}
                  </h3>
                </div>
                <p className="text-xs font-medium text-[#1E5C4F] mt-1.5">
                  Use: {cat.binSuggestion}
                </p>
                <p className="text-xs text-[#65716B] mt-1 leading-relaxed">
                  {cat.stagingAction}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: ONE-STEP FOCUS MODE */}
      {activeTab === 'focus' && (
        <>
          {totalSteps === 0 ? (
            <div className="bg-white rounded-2xl border border-[#DDE2DE] p-8 sm:p-10 text-center max-w-xl mx-auto animate-gentle-in">
              <h2 className="font-display text-xl font-semibold text-[#18201C]">
                Your items are categorized and ready
              </h2>
              <p className="text-sm text-[#4D5953] mt-2 leading-relaxed">
                Review or tweak the detected groups in Items & Bins, then generate your ultra-tiny step-by-step checklist.
              </p>
              <button
                type="button"
                onClick={() => onChangeTab('items')}
                className="mt-6 min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] rounded-lg transition-colors cursor-pointer"
              >
                Review Items & Build Steps
              </button>
            </div>
          ) : allResolved && session.steps[activeStepIndex]?.status !== 'todo' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-gentle-in">
              <div className="lg:col-span-6">
                <PhotoSpotViewer
                  src={session.imageDataUrl}
                  alt={session.analysis.pileTitle}
                />
              </div>
              <div className="lg:col-span-6 bg-white rounded-2xl border border-[#DDE2DE] p-7 sm:p-9">
                <span className="font-mono text-xs text-[#1E5C4F] tabular-nums">
                  {doneCount} completed{skippedCount > 0 ? ` · ${skippedCount} skipped` : ''}
                </span>
                <h2 className="font-display text-3xl font-semibold text-[#18201C] tracking-tight mt-2 text-balance">
                  You made it through the list.
                </h2>
                <p className="text-[15px] text-[#4D5953] mt-3 leading-relaxed">
                  {skippedCount > 0
                    ? 'You can leave the skipped steps for another day or revisit them one at a time whenever you feel ready.'
                    : 'Every step on this pile is marked done. Stopping here is a complete win — you do not need to keep hunting for more to fix.'}
                </p>

                <div className="mt-7 flex flex-col sm:flex-row flex-wrap gap-3">
                  {skippedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleRevisitSkipped}
                      className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] rounded-lg transition-colors cursor-pointer"
                    >
                      Revisit {skippedCount} Skipped {skippedCount === 1 ? 'Step' : 'Steps'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onScanNew}
                    className={`min-h-[44px] px-5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      skippedCount === 0
                        ? 'text-white bg-[#1E5C4F] hover:bg-[#16473D]'
                        : 'text-[#18201C] bg-[#EFF2F0] hover:bg-[#E2E7E4]'
                    }`}
                  >
                    Scan Another Pile
                  </button>
                  <button
                    type="button"
                    onClick={onResetProgress}
                    className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#4D5953] hover:text-[#18201C] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Start Over</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            activeStep && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-gentle-in">
                {/* Left: Active Photo Anchor */}
                <div className="lg:col-span-5 space-y-3">
                  <PhotoSpotViewer
                    src={session.imageDataUrl}
                    alt={`Photo highlighting ${activeStep.targetLabels.join(', ') || activeStep.title}`}
                    activeSpot={activeStep.spot}
                    activeLabel={activeStep.targetLabels[0]}
                  />
                  <p className="text-xs text-[#65716B] leading-relaxed">
                    {activeStep.spot
                      ? 'The highlighted spot shows roughly where to look first.'
                      : session.analysis.reassuranceNote}
                  </p>
                </div>

                {/* Right: Single Calm Step Card */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DDE2DE] p-6 sm:p-8 flex flex-col gap-6">
                  {/* Quiet metadata line (zero pills!) */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#65716B] tabular-nums">
                      <span className="font-medium text-[#18201C]">
                        Step {activeStepIndex + 1} of {totalSteps}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeStep.phase}</span>
                      {activeCategory && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeCategory.name}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>~{formatSeconds(activeStep.estimatedSeconds)}</span>
                    </div>

                    {/* Step status text when viewing an already resolved step */}
                    {activeStep.status !== 'todo' && (
                      <span className="text-xs font-medium text-[#1E5C4F]">
                        {activeStep.status === 'done' ? 'Completed' : 'Skipped'}
                      </span>
                    )}
                  </div>

                  {/* Primary step copy */}
                  <div>
                    <h2 className="font-display text-2xl sm:text-[1.85rem] font-semibold leading-tight text-[#18201C] tracking-tight text-balance">
                      {activeStep.title}
                    </h2>
                    <p className="mt-3 text-[16px] leading-[1.65] text-[#35403B]">
                      {activeStep.instruction}
                    </p>
                    {activeCategory && activeStep.phase !== 'Prep' && (
                      <p className="mt-2.5 text-xs text-[#65716B]">
                        Place in: <span className="font-medium text-[#4D5953]">{activeCategory.binSuggestion}</span> — {activeCategory.stagingAction}
                      </p>
                    )}
                  </div>

                  {/* OCD-friendly explicit stopping boundary (soft tonal wash, NO border-l-4) */}
                  <div className="rounded-xl bg-[#FBF4EA] border border-[#EAD9BF] px-4 py-3.5">
                    <p className="text-xs font-semibold text-[#8A5110]">
                      Where to stop
                    </p>
                    <p className="text-sm text-[#4A3519] mt-1 leading-relaxed">
                      {activeStep.stoppingRule}
                    </p>
                  </div>

                  {/* Shrunk sub-steps if user requested "Break down smaller" */}
                  {activeStep.subSteps && activeStep.subSteps.length > 0 && (
                    <div className="rounded-xl bg-[#F6F7F6] border border-[#DDE2DE] p-4 space-y-2.5">
                      <p className="text-xs font-semibold text-[#18201C]">
                        Smaller micro-steps (just check one at a time)
                      </p>
                      <ul className="space-y-2">
                        {activeStep.subSteps.map((sub) => (
                          <li key={sub.id}>
                            <label className="flex items-start gap-3 cursor-pointer py-1">
                              <input
                                type="checkbox"
                                checked={sub.done}
                                onChange={() => onToggleSubStep(activeStep.id, sub.id)}
                                className="mt-1 w-4 h-4 accent-[#1E5C4F] cursor-pointer shrink-0"
                              />
                              <span
                                className={`text-sm leading-snug flex-1 ${
                                  sub.done ? 'line-through text-[#7B8680]' : 'text-[#18201C]'
                                }`}
                              >
                                {sub.text}
                              </span>
                              <span className="font-mono text-xs text-[#65716B] tabular-nums shrink-0">
                                {sub.estimatedSeconds}s
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {shrinkError && (
                    <p className="text-xs text-[#A6362B] bg-[#FBEFEE] border border-[#EBCBC7] rounded-lg px-3 py-2">
                      {shrinkError}
                    </p>
                  )}

                  {/* Built-in Gentle Timer */}
                  <FocusTimer
                    defaultSeconds={activeStep.estimatedSeconds}
                    resetKey={activeStep.id}
                    soundEnabled={soundEnabled}
                    onToggleSound={onToggleSound}
                  />

                  {/* Low-shame permission nudge */}
                  <p className="text-xs text-[#65716B] italic">
                    {activeStep.permissionNudge}
                  </p>

                  {/* Action Controls */}
                  <div className="pt-4 border-t border-[#EFF2F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          activeStep.status === 'done'
                            ? onUpdateStepStatus(activeStep.id, 'todo', false)
                            : handleMarkDone(activeStep.id, true)
                        }
                        className="min-h-[48px] px-6 py-2.5 text-sm font-medium text-white bg-[#1E5C4F] hover:bg-[#16473D] rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {activeStep.status === 'done' ? 'Undo Done' : 'Mark Done'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={shrinkingStepId === activeStep.id}
                        onClick={() => onShrinkStep(activeStep.id)}
                        className="min-h-[48px] px-4 py-2.5 text-sm font-medium text-[#18201C] bg-[#EFF2F0] hover:bg-[#E2E7E4] disabled:opacity-50 rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {shrinkingStepId === activeStep.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Minimize2 className="w-4 h-4" />
                        )}
                        <span>
                          {shrinkingStepId === activeStep.id
                            ? 'Shrinking…'
                            : activeStep.subSteps?.length
                              ? 'Shrink Again'
                              : 'Break Down Smaller'}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-1">
                      {activeStep.status !== 'done' && (
                        <button
                          type="button"
                          onClick={() => onUpdateStepStatus(activeStep.id, 'skipped', true)}
                          className="min-h-[40px] px-3 py-2 text-xs font-medium text-[#65716B] hover:text-[#18201C] hover:bg-[#EFF2F0] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          <span>Skip</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={activeStepIndex <= 0}
                        onClick={() =>
                          onSelectActiveStep(session.steps[activeStepIndex - 1].id)
                        }
                        aria-label="Previous step"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#4D5953] hover:text-[#18201C] hover:bg-[#EFF2F0] disabled:opacity-30 transition-colors cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={activeStepIndex >= totalSteps - 1}
                        onClick={() =>
                          onSelectActiveStep(session.steps[activeStepIndex + 1].id)
                        }
                        aria-label="Next step"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#4D5953] hover:text-[#18201C] hover:bg-[#EFF2F0] disabled:opacity-30 transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          )}
        </>
      )}

      {/* TAB 2: FULL CHECKLIST ROADMAP */}
      {activeTab === 'checklist' && (
        <div className="space-y-6 animate-gentle-in">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-[#EFF2F0] rounded-lg">
              {(
                [
                  { id: 'all', label: `All (${totalSteps})` },
                  { id: 'todo', label: `Left (${remainingCount})` },
                  { id: 'done', label: `Done (${doneCount})` },
                  { id: 'skipped', label: `Skipped (${skippedCount})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChecklistFilter(opt.id)}
                  className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    checklistFilter === opt.id
                      ? 'bg-white text-[#18201C] shadow-[0_1px_2px_rgba(24,32,28,0.08)]'
                      : 'text-[#4D5953] hover:text-[#18201C]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {doneCount + skippedCount > 0 && (
              <button
                type="button"
                onClick={onResetProgress}
                className="min-h-[36px] px-3 py-1 text-xs font-medium text-[#65716B] hover:text-[#18201C] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset progress</span>
              </button>
            )}
          </div>

          {filteredSteps.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#DDE2DE] p-8 text-center">
              <p className="text-sm text-[#4D5953]">No steps match this filter.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {PHASE_ORDER.map((phase) => {
                const entries = groupedByPhase.get(phase) || [];
                if (entries.length === 0) return null;
                return (
                  <section
                    key={phase}
                    className="bg-white rounded-xl border border-[#DDE2DE] overflow-hidden"
                  >
                    <div className="px-5 py-3.5 bg-[#F9FAF9] border-b border-[#DDE2DE] flex items-center justify-between">
                      <h2 className="font-display text-sm font-semibold text-[#18201C]">
                        {phase}
                      </h2>
                      <span className="text-xs text-[#65716B] tabular-nums">
                        {entries.filter((e) => e.step.status === 'done').length} of {entries.length} done
                      </span>
                    </div>

                    <ul className="divide-y divide-[#EFF2F0]">
                      {entries.map(({ step, index }) => {
                        const cat = categoryById.get(step.categoryId);
                        const isDone = step.status === 'done';
                        const isSkipped = step.status === 'skipped';
                        return (
                          <li
                            key={step.id}
                            className="px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-[#FAFBF9] transition-colors"
                          >
                            <div className="flex items-start gap-3.5 min-w-0">
                              <button
                                type="button"
                                aria-label={
                                  isDone ? `Mark step ${index + 1} not done` : `Mark step ${index + 1} done`
                                }
                                onClick={() =>
                                  isDone
                                    ? onUpdateStepStatus(step.id, 'todo', false)
                                    : handleMarkDone(step.id, false)
                                }
                                className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  isDone
                                    ? 'bg-[#1E5C4F] border-[#1E5C4F] text-white'
                                    : 'bg-white border-[#C5CEC8] hover:border-[#1E5C4F]'
                                }`}
                              >
                                {isDone && <Check className="w-3.5 h-3.5" />}
                              </button>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-baseline gap-2">
                                  <span className="font-mono text-xs text-[#65716B] tabular-nums">
                                    {String(index + 1).padStart(2, '0')}
                                  </span>
                                  <h3
                                    className={`text-sm font-semibold ${
                                      isDone
                                        ? 'line-through text-[#7B8680]'
                                        : isSkipped
                                          ? 'text-[#65716B]'
                                          : 'text-[#18201C]'
                                    }`}
                                  >
                                    {step.title}
                                  </h3>
                                </div>
                                <p className="text-sm text-[#4D5953] mt-1 leading-relaxed">
                                  {step.instruction}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[#65716B] mt-1.5 tabular-nums">
                                  {cat && <span>{cat.name}</span>}
                                  <span aria-hidden="true">·</span>
                                  <span>~{formatSeconds(step.estimatedSeconds)}</span>
                                  {isSkipped && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-[#9A5B13]">Skipped</span>
                                    </>
                                  )}
                                </div>
                                <p className="text-xs text-[#8A5110] mt-1.5">
                                  Stop: {step.stoppingRule}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onSelectActiveStep(step.id);
                                onChangeTab('focus');
                              }}
                              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#1E5C4F] hover:bg-[#E8F1EE] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start ml-9 sm:ml-0 cursor-pointer"
                            >
                              Focus this step
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DETECTED ITEMS & CATEGORIES STUDIO */}
      {activeTab === 'items' && (
        <ItemsStudio
          imageDataUrl={session.imageDataUrl}
          analysis={session.analysis}
          preferences={session.preferences}
          rebuilding={rebuildingSteps}
          hasExistingSteps={totalSteps > 0}
          error={rebuildError}
          onUpdateAnalysis={onUpdateAnalysis}
          onUpdatePreferences={onUpdatePreferences}
          onRebuildSteps={onRebuildSteps}
        />
      )}
    </main>
  );
};

import { useEffect, useRef, useState } from 'react';
import type {
  MicroStep,
  PileAnalysis,
  PilePreferences,
  PileSession,
} from './types';
import { analyzePileApi, generateStepsApi, shrinkStepApi } from './lib/api';
import { createThumbnailDataUrl } from './lib/image';
import { deleteSessionById, loadSessions, upsertSession } from './lib/storage';
import { Header, type AppView } from './components/Header';
import { CaptureView, type ScanStage } from './components/CaptureView';
import { SavedPilesView } from './components/SavedPilesView';
import { WorkspaceView, type WorkspaceTab } from './components/WorkspaceView';

const DEFAULT_PREFERENCES: PilePreferences = {
  energy: 'medium',
  goal: 'sort-categories',
  granularity: 'single-item',
  userNote: '',
};

export default function App() {
  const [sessions, setSessions] = useState<PileSession[]>(() => loadSessions());
  const [currentView, setCurrentView] = useState<AppView>('capture');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('focus');
  const [preferences, setPreferences] = useState<PilePreferences>(DEFAULT_PREFERENCES);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [scanStage, setScanStage] = useState<ScanStage>('idle');
  const [scanError, setScanError] = useState<string | null>(null);
  const [rebuildingSteps, setRebuildingSteps] = useState(false);
  const [rebuildError, setRebuildError] = useState<string | null>(null);
  const [shrinkingStepId, setShrinkingStepId] = useState<string | null>(null);
  const [shrinkError, setShrinkError] = useState<string | null>(null);

  const fileInputTriggerRef = useRef<(() => void) | null>(null);

  const activeSession =
    activeSessionId ? sessions.find((s) => s.id === activeSessionId) ?? null : null;

  useEffect(() => {
    if (currentView === 'workspace' && !activeSession) {
      setCurrentView('capture');
    }
  }, [currentView, activeSession]);

  const persistSession = (updated: PileSession) => {
    const stamped: PileSession = {
      ...updated,
      updatedAt: new Date().toISOString(),
    };
    setSessions(upsertSession(stamped));
  };

  const handleStartNewScan = () => {
    setScanError(null);
    setCurrentView('capture');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRunScan = async (
    imageDataUrl: string,
    mimeType: string,
    mode: 'full' | 'items-first',
    sourceLabel?: string,
  ) => {
    setScanError(null);
    setRebuildError(null);
    setShrinkError(null);
    setScanStage('analyzing');

    try {
      const analysis = await analyzePileApi({
        imageBase64: imageDataUrl,
        mimeType,
        preferences,
      });

      let steps: MicroStep[] = [];
      if (mode === 'full') {
        setScanStage('breaking-down');
        steps = await generateStepsApi({
          analysis,
          preferences,
        });
      }

      const thumbUrl = await createThumbnailDataUrl(imageDataUrl, 860, 0.78);
      const now = new Date().toISOString();
      const newSession: PileSession = {
        id: `pile-${Date.now().toString(36)}`,
        createdAt: now,
        updatedAt: now,
        imageDataUrl: thumbUrl,
        imageSourceLabel: sourceLabel,
        preferences: { ...preferences },
        analysis,
        steps,
        activeStepId: steps[0]?.id ?? null,
      };

      const nextList = upsertSession(newSession);
      setSessions(nextList);
      setActiveSessionId(newSession.id);
      setWorkspaceTab(mode === 'items-first' ? 'items' : 'focus');
      setCurrentView('workspace');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while scanning this photo. Please try again.',
      );
    } finally {
      setScanStage('idle');
    }
  };

  const handleUpdateStepStatus = (
    stepId: string,
    status: MicroStep['status'],
    advance = false,
  ) => {
    if (!activeSession) return;
    const nextSteps = activeSession.steps.map((s) =>
      s.id === stepId ? { ...s, status } : s,
    );

    let nextActiveId = activeSession.activeStepId;
    if (advance) {
      const currentIdx = nextSteps.findIndex((s) => s.id === stepId);
      const after = nextSteps.findIndex((s, idx) => idx > currentIdx && s.status === 'todo');
      const wrap = after === -1 ? nextSteps.findIndex((s) => s.status === 'todo') : after;
      nextActiveId = wrap !== -1 ? nextSteps[wrap].id : stepId;
    }

    persistSession({
      ...activeSession,
      steps: nextSteps,
      activeStepId: nextActiveId,
    });
  };

  const handleToggleSubStep = (stepId: string, subStepId: string) => {
    if (!activeSession) return;
    const nextSteps = activeSession.steps.map((s) => {
      if (s.id !== stepId || !s.subSteps) return s;
      return {
        ...s,
        subSteps: s.subSteps.map((sub) =>
          sub.id === subStepId ? { ...sub, done: !sub.done } : sub,
        ),
      };
    });
    persistSession({ ...activeSession, steps: nextSteps });
  };

  const handleShrinkStep = async (stepId: string) => {
    if (!activeSession) return;
    const target = activeSession.steps.find((s) => s.id === stepId);
    if (!target) return;

    setShrinkError(null);
    setShrinkingStepId(stepId);
    try {
      const subSteps = await shrinkStepApi({
        step: target,
        pileTitle: activeSession.analysis.pileTitle,
        energy: activeSession.preferences.energy,
      });

      persistSession({
        ...activeSession,
        steps: activeSession.steps.map((s) =>
          s.id === stepId ? { ...s, subSteps } : s,
        ),
      });
    } catch (err) {
      setShrinkError(
        err instanceof Error ? err.message : 'Could not break this step down smaller.',
      );
    } finally {
      setShrinkingStepId(null);
    }
  };

  const handleUpdateAnalysis = (nextAnalysis: PileAnalysis) => {
    if (!activeSession) return;
    persistSession({ ...activeSession, analysis: nextAnalysis });
  };

  const handleUpdateSessionPreferences = (nextPrefs: PilePreferences) => {
    if (!activeSession) return;
    persistSession({ ...activeSession, preferences: nextPrefs });
  };

  const handleRebuildSteps = async () => {
    if (!activeSession) return;
    setRebuildError(null);
    setRebuildingSteps(true);
    try {
      const steps = await generateStepsApi({
        analysis: activeSession.analysis,
        preferences: activeSession.preferences,
      });
      persistSession({
        ...activeSession,
        steps,
        activeStepId: steps[0]?.id ?? null,
      });
      setWorkspaceTab('focus');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setRebuildError(
        err instanceof Error ? err.message : 'Could not rebuild the checklist.',
      );
    } finally {
      setRebuildingSteps(false);
    }
  };

  const handleResetProgress = () => {
    if (!activeSession) return;
    const resetSteps = activeSession.steps.map((s) => ({
      ...s,
      status: 'todo' as const,
      subSteps: s.subSteps?.map((sub) => ({ ...sub, done: false })),
    }));
    persistSession({
      ...activeSession,
      steps: resetSteps,
      activeStepId: resetSteps[0]?.id ?? null,
    });
    setWorkspaceTab('focus');
  };

  const handleResumeSession = (sessionId: string) => {
    const found = sessions.find((s) => s.id === sessionId);
    if (!found) return;
    setActiveSessionId(sessionId);
    setWorkspaceTab(found.steps.length > 0 ? 'focus' : 'items');
    setCurrentView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSession = (sessionId: string) => {
    const next = deleteSessionById(sessionId);
    setSessions(next);
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F6] text-[#18201C]">
      <Header
        currentView={currentView}
        hasActiveSession={Boolean(activeSession)}
        savedCount={sessions.length}
        onNavigate={(view) => {
          setCurrentView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onStartNewScan={handleStartNewScan}
      />

      <div className="flex-1">
        {currentView === 'capture' && (
          <CaptureView
            preferences={preferences}
            onChangePreferences={setPreferences}
            scanStage={scanStage}
            scanError={scanError}
            onRunScan={handleRunScan}
            onClearError={() => setScanError(null)}
            fileInputTriggerRef={fileInputTriggerRef}
          />
        )}

        {currentView === 'workspace' && activeSession && (
          <WorkspaceView
            session={activeSession}
            activeTab={workspaceTab}
            soundEnabled={soundEnabled}
            rebuildingSteps={rebuildingSteps}
            rebuildError={rebuildError}
            shrinkingStepId={shrinkingStepId}
            shrinkError={shrinkError}
            onChangeTab={setWorkspaceTab}
            onToggleSound={() => setSoundEnabled((prev) => !prev)}
            onUpdateStepStatus={handleUpdateStepStatus}
            onToggleSubStep={handleToggleSubStep}
            onSelectActiveStep={(stepId) => {
              setShrinkError(null);
              persistSession({ ...activeSession, activeStepId: stepId });
            }}
            onShrinkStep={handleShrinkStep}
            onUpdateAnalysis={handleUpdateAnalysis}
            onUpdatePreferences={handleUpdateSessionPreferences}
            onRebuildSteps={handleRebuildSteps}
            onResetProgress={handleResetProgress}
            onScanNew={handleStartNewScan}
          />
        )}

        {currentView === 'history' && (
          <SavedPilesView
            sessions={sessions}
            onResume={handleResumeSession}
            onDelete={handleDeleteSession}
            onStartNew={handleStartNewScan}
          />
        )}
      </div>

      {/* Compact mobile navigation bar (keeps aggregate sticky height under 15% of viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden sticky bottom-0 z-30 h-14 bg-[#F6F7F6]/95 backdrop-blur-md border-t border-[#DDE2DE] grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => setCurrentView('capture')}
          className={`text-xs font-medium cursor-pointer ${
            currentView === 'capture' ? 'text-[#1E5C4F]' : 'text-[#65716B]'
          }`}
        >
          New Scan
        </button>
        <button
          type="button"
          disabled={!activeSession}
          onClick={() => setCurrentView('workspace')}
          className={`text-xs font-medium cursor-pointer disabled:opacity-35 ${
            currentView === 'workspace' ? 'text-[#1E5C4F]' : 'text-[#65716B]'
          }`}
        >
          Current Plan
        </button>
        <button
          type="button"
          onClick={() => setCurrentView('history')}
          className={`text-xs font-medium cursor-pointer ${
            currentView === 'history' ? 'text-[#1E5C4F]' : 'text-[#65716B]'
          }`}
        >
          {sessions.length > 0 ? `My Piles (${sessions.length})` : 'My Piles'}
        </button>
      </nav>

      <footer className="hidden sm:block border-t border-[#DDE2DE] mt-16">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 py-6 flex items-center justify-between gap-4 text-xs text-[#65716B]">
          <span>Clearpile</span>
          <span>Photos are processed to build your plan and saved only on your device.</span>
        </div>
      </footer>
    </div>
  );
}

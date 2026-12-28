export type EnergyLevel = 'low' | 'medium' | 'high';
export type DeclutterGoal = 'clear-surface' | 'sort-categories' | 'full-reset';
export type BreakdownGranularity = 'single-item' | 'tiny-zone';

export interface SpotRegion {
  /** Center X coordinate in percent (0-100) relative to image width */
  x: number;
  /** Center Y coordinate in percent (0-100) relative to image height */
  y: number;
  /** Approximate width in percent (0-100) */
  w?: number;
  /** Approximate height in percent (0-100) */
  h?: number;
}

export interface SortingCategory {
  id: string;
  name: string;
  /** Short description of what goes in this category/staging spot */
  stagingAction: string;
  /** Plain-language label for the temporary bin or spot to grab */
  binSuggestion: string;
  /** Logical sorting order (1 = first to clear, e.g., trash/dishes) */
  priority: number;
  /** Semantic accent key (never color-only; always paired with text) */
  tone: 'trash' | 'wash' | 'laundry' | 'keep' | 'relocate' | 'paper' | 'tech' | 'decide';
}

export interface DetectedItem {
  id: string;
  name: string;
  /** Approximate count or quantity phrase, e.g. "2 mugs" or "small stack" */
  quantity: string;
  /** Human-readable position in the photo, e.g. "front-left corner" */
  locationHint: string;
  /** ID referencing a SortingCategory */
  categoryId: string;
  /** Optional normalized region on the photo */
  spot?: SpotRegion;
  /** Whether the user wants to include this item in the checklist */
  included: boolean;
}

export interface MicroStep {
  id: string;
  title: string;
  instruction: string;
  categoryId: string;
  phase: 'Prep' | 'Quick Clear' | 'Sort' | 'Finish';
  targetItemIds: string[];
  targetLabels: string[];
  estimatedSeconds: number;
  /** Concrete stopping rule so OCD perfectionism knows when to stop */
  stoppingRule: string;
  /** Gentle low-shame reminder */
  permissionNudge: string;
  /** Primary focal point in the photo for visual anchoring */
  spot?: SpotRegion;
  /** Sub-steps created when the user clicks "Break down smaller" */
  subSteps?: SubStep[];
  status: 'todo' | 'done' | 'skipped';
}

export interface SubStep {
  id: string;
  text: string;
  estimatedSeconds: number;
  done: boolean;
}

export interface PileAnalysis {
  pileTitle: string;
  sceneSummary: string;
  estimatedTotalMinutes: number;
  reassuranceNote: string;
  categories: SortingCategory[];
  items: DetectedItem[];
}

export interface PilePreferences {
  energy: EnergyLevel;
  goal: DeclutterGoal;
  granularity: BreakdownGranularity;
  userNote: string;
}

export interface PileSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  imageDataUrl: string;
  imageSourceLabel?: string;
  preferences: PilePreferences;
  analysis: PileAnalysis;
  steps: MicroStep[];
  /** Step ID currently highlighted in Focus Mode */
  activeStepId: string | null;
}

export interface AnalyzePileRequest {
  imageBase64: string;
  mimeType: string;
  preferences: PilePreferences;
}

export interface GenerateStepsRequest {
  analysis: PileAnalysis;
  preferences: PilePreferences;
}

export interface ShrinkStepRequest {
  step: MicroStep;
  pileTitle: string;
  energy: EnergyLevel;
}

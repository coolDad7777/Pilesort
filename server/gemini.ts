import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';

const ALLOWED_TONES = new Set([
  'trash',
  'wash',
  'laundry',
  'keep',
  'relocate',
  'paper',
  'tech',
  'decide',
]);

const ALLOWED_PHASES = new Set(['Prep', 'Quick Clear', 'Sort', 'Finish']);

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Check your key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function safeJsonParse<T>(raw: string | undefined, fallbackMsg: string): T {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    throw new Error(fallbackMsg);
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // Strip possible markdown code fences just in case
    const cleaned = trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    return JSON.parse(cleaned) as T;
  }
}

export interface RawCategory {
  id: string;
  name: string;
  stagingAction: string;
  binSuggestion: string;
  priority: number;
  tone: string;
}

export interface RawItem {
  id: string;
  name: string;
  quantity: string;
  locationHint: string;
  categoryId: string;
  spotX?: number;
  spotY?: number;
  spotW?: number;
  spotH?: number;
}

export interface RawAnalysis {
  pileTitle: string;
  sceneSummary: string;
  estimatedTotalMinutes: number;
  reassuranceNote: string;
  categories: RawCategory[];
  items: RawItem[];
}

export interface RawPreferences {
  energy: 'low' | 'medium' | 'high';
  goal: 'clear-surface' | 'sort-categories' | 'full-reset';
  granularity: 'single-item' | 'tiny-zone';
  userNote: string;
}

export interface RawMicroStep {
  id: string;
  title: string;
  instruction: string;
  categoryId: string;
  phase: string;
  targetItemIds: string[];
  targetLabels: string[];
  estimatedSeconds: number;
  stoppingRule: string;
  permissionNudge: string;
}

export interface RawSubStep {
  id: string;
  text: string;
  estimatedSeconds: number;
}

export async function analyzePileImage(
  imageBase64: string,
  mimeType: string,
  preferences: RawPreferences,
) {
  const ai = getClient();

  const energyDesc =
    preferences.energy === 'low'
      ? 'Low energy — keep categories ultra simple (3 to 4 max) and focus only on easy visible wins.'
      : preferences.energy === 'high'
        ? 'High energy — thorough, logical sorting categories (4 to 6 max) for a satisfying reset.'
        : 'Medium energy — balanced, clear categories (4 to 5 max) with no fiddly micro-subcategories.';

  const goalDesc =
    preferences.goal === 'clear-surface'
      ? 'Goal: Quickly clear the visible surface into temporary staging spots so the area looks calm.'
      : preferences.goal === 'full-reset'
        ? 'Goal: Sort every item and group it logically so it is ready to return to a permanent home.'
        : 'Goal: Sort items cleanly into logical holding categories without wandering all over the house.';

  const noteText = preferences.userNote?.trim()
    ? `User context note: "${preferences.userNote.trim()}"`
    : 'No extra user note.';

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: `You are a calm, deeply practical organization specialist helping someone with ADHD and OCD who feels frozen in front of a messy pile.
Your tone is warm, matter-of-fact, zero-shame, and concrete. Never scold, never use exclamation overload, never use therapy clichés or patronizing fluff.
Inspect the photo closely and identify the REAL, specific visible items in the pile (colors, types, recognizable objects, clusters). Do not invent items that are not in the image.
Group those items into logical sorting categories ordered from easiest high-impact clear first (e.g., priority 1: trash/recycling or dishes, then laundry, then cables/tech, then papers, then lives elsewhere, then stays here).
Give each detected item approximate center coordinates (spotX, spotY from 0 to 100 as percentages of image width/height, left=0 right=100, top=0 bottom=100) and rough size (spotW, spotH from 6 to 45).
Keep category count manageable (3 to 6 categories) so an ADHD/OCD brain never feels overwhelmed by decision fatigue.
Identify between 5 and 16 distinct main items or tight visual clusters clearly visible in the photo.`,
    input: [
      {
        type: 'image',
        mime_type: mimeType,
        data: imageBase64,
      },
      {
        type: 'text',
        text: `Analyze this photo of a messy pile, identify the main items present, and group them into logical sorting categories.
${energyDesc}
${goalDesc}
${noteText}`,
      },
    ],
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          pileTitle: {
            type: 'string',
            description: 'Short plain title for this pile, e.g. "Home Desk Surface" or "Bedroom Chair Laundry". Max 5 words.',
          },
          sceneSummary: {
            type: 'string',
            description: 'One calm sentence describing what you actually see in the photo.',
          },
          estimatedTotalMinutes: {
            type: 'integer',
            description: 'Realistic total minutes to sort this pile at a gentle pace (between 5 and 45).',
          },
          reassuranceNote: {
            type: 'string',
            description: 'One short, grounded, non-cheesy reassurance tailored to this pile.',
          },
          categories: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'Short lowercase slug ID, e.g. "dishes", "paperwork".' },
                name: { type: 'string', description: 'Plain category name, 1 to 3 words.' },
                stagingAction: {
                  type: 'string',
                  description: 'Where to place these items temporarily while sorting (e.g. "Stack neatly near the door").',
                },
                binSuggestion: {
                  type: 'string',
                  description: 'Simple container/zone to grab (e.g. "Empty tote bag" or "Left corner of floor").',
                },
                priority: { type: 'integer', description: '1 = clear first, ascending order.' },
                tone: {
                  type: 'string',
                  description: 'One of: trash, wash, laundry, keep, relocate, paper, tech, decide.',
                },
              },
              required: ['id', 'name', 'stagingAction', 'binSuggestion', 'priority', 'tone'],
            },
          },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'Short unique ID like "item-1".' },
                name: { type: 'string', description: 'Specific recognizable item description, e.g. "Navy coffee mug" or "Tangled white USB cables".' },
                quantity: { type: 'string', description: 'Short count or phrase, e.g. "1 mug" or "4–5 pens" or "small stack".' },
                locationHint: { type: 'string', description: 'Short clear location in photo, e.g. "front-left edge", "draped on left arm".' },
                categoryId: { type: 'string', description: 'Must match one of the category ids above.' },
                spotX: { type: 'number', description: 'Approximate horizontal center 0-100.' },
                spotY: { type: 'number', description: 'Approximate vertical center 0-100.' },
                spotW: { type: 'number', description: 'Approximate width 6-45.' },
                spotH: { type: 'number', description: 'Approximate height 6-45.' },
              },
              required: ['id', 'name', 'quantity', 'locationHint', 'categoryId', 'spotX', 'spotY'],
            },
          },
        },
        required: [
          'pileTitle',
          'sceneSummary',
          'estimatedTotalMinutes',
          'reassuranceNote',
          'categories',
          'items',
        ],
      },
    },
  });

  const parsed = safeJsonParse<RawAnalysis>(
    interaction.output_text,
    'Could not read the scan result. Please try again.',
  );

  const rawCategories = Array.isArray(parsed.categories) ? parsed.categories : [];
  if (rawCategories.length === 0) {
    throw new Error('No sorting categories could be identified from this photo.');
  }

  const categories = rawCategories
    .map((cat, idx) => ({
      id: (cat.id || `cat-${idx + 1}`).toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
      name: String(cat.name || `Group ${idx + 1}`).trim(),
      stagingAction: String(cat.stagingAction || 'Set aside in its holding zone').trim(),
      binSuggestion: String(cat.binSuggestion || 'Open spot nearby').trim(),
      priority: Number.isFinite(cat.priority) ? cat.priority : idx + 1,
      tone: (ALLOWED_TONES.has(cat.tone) ? cat.tone : 'keep') as
        | 'trash'
        | 'wash'
        | 'laundry'
        | 'keep'
        | 'relocate'
        | 'paper'
        | 'tech'
        | 'decide',
    }))
    .sort((a, b) => a.priority - b.priority);

  const validCategoryIds = new Set(categories.map((c) => c.id));
  const fallbackCategoryId = categories[0].id;

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items = rawItems.map((item, idx) => {
    const normalizedCat = (item.categoryId || '').toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    const spot =
      typeof item.spotX === 'number' && typeof item.spotY === 'number'
        ? {
            x: clamp(item.spotX, 4, 96),
            y: clamp(item.spotY, 4, 96),
            w: typeof item.spotW === 'number' ? clamp(item.spotW, 8, 50) : 18,
            h: typeof item.spotH === 'number' ? clamp(item.spotH, 8, 50) : 16,
          }
        : undefined;

    return {
      id: item.id || `item-${idx + 1}`,
      name: String(item.name || 'Visible item').trim(),
      quantity: String(item.quantity || '1 item').trim(),
      locationHint: String(item.locationHint || 'in the pile').trim(),
      categoryId: validCategoryIds.has(normalizedCat) ? normalizedCat : fallbackCategoryId,
      spot,
      included: true,
    };
  });

  return {
    pileTitle: String(parsed.pileTitle || 'Your Pile Plan').trim(),
    sceneSummary: String(parsed.sceneSummary || 'I mapped the visible items into manageable sorting groups.').trim(),
    estimatedTotalMinutes: clamp(Math.round(parsed.estimatedTotalMinutes || 12), 3, 60),
    reassuranceNote: String(
      parsed.reassuranceNote || 'You do not have to finish everything in one stretch. Clearing even two items changes the room.',
    ).trim(),
    categories,
    items,
  };
}

export async function generateMicroSteps(
  analysis: {
    pileTitle: string;
    sceneSummary: string;
    categories: Array<{
      id: string;
      name: string;
      stagingAction: string;
      binSuggestion: string;
      priority: number;
      tone: string;
    }>;
    items: Array<{
      id: string;
      name: string;
      quantity: string;
      locationHint: string;
      categoryId: string;
      spot?: { x: number; y: number; w?: number; h?: number };
      included: boolean;
    }>;
  },
  preferences: RawPreferences,
) {
  const ai = getClient();

  const activeItems = analysis.items.filter((i) => i.included);
  if (activeItems.length === 0) {
    throw new Error('Include at least one item before generating steps.');
  }

  const itemById = new Map(activeItems.map((i) => [i.id, i]));
  const activeCatIds = new Set(activeItems.map((i) => i.categoryId));
  const activeCategories = analysis.categories.filter((c) => activeCatIds.has(c.id));

  const granularityRule =
    preferences.granularity === 'single-item'
      ? `GRANULARITY: ULTRA-GRANULAR (one item or tight matching pair per step).
Every single step in "Quick Clear" and "Sort" must focus on moving JUST ONE specific item (or gathering one tiny matching group like "the 3 pens"). Never combine unrelated items in one step.`
      : `GRANULARITY: TINY ZONE (one small zone or category cluster per step).
Group 1 to 3 adjacent items of the same category into one crisp 1–2 minute step. Keep steps calm and small.`;

  const energyRule =
    preferences.energy === 'low'
      ? 'Energy is LOW: Keep instructions physically effortless, suggest temporary staging spots over walking around the house, and cap steps at roughly 30–60 seconds each.'
      : preferences.energy === 'high'
        ? 'Energy is HIGH: Steps can take items straight to logical homes when easy, while still keeping each individual step focused and one-thing-at-a-time.'
        : 'Energy is MEDIUM: Use staging bins/spots first, then a quick finish reset.';

  const goalRule =
    preferences.goal === 'clear-surface'
      ? 'Goal: Clear the surface quickly. Move things into holding spots without worrying about filing or deep organizing today.'
      : preferences.goal === 'full-reset'
        ? 'Goal: Full calm reset. Finish with a simple visual wipe/straighten step.'
        : 'Goal: Sort cleanly into categories so everything is grouped and easy to finish later.';

  const inputPayload = {
    pileTitle: analysis.pileTitle,
    sceneSummary: analysis.sceneSummary,
    categories: activeCategories,
    items: activeItems.map(({ id, name, quantity, locationHint, categoryId }) => ({
      id,
      name,
      quantity,
      locationHint,
      categoryId,
    })),
    userNote: preferences.userNote?.trim() || undefined,
  };

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: `You are a granular task breakdown engine built specifically for people with ADHD and OCD.
Your job is to take an already-categorized inventory of items from a messy pile and convert it into an ultra-low-friction, sequential step-by-step checklist.

CRITICAL RULES:
1. Start with exactly 1 tiny "Prep" step (e.g., set down a bag/basket or make one empty corner for sorting) so the user never wanders mid-task.
2. Follow category priority order (trash/dishes/obvious clutter first in "Quick Clear", then remaining groups in "Sort", and 1 brief "Finish" step such as straightening or returning items / wiping one spot).
3. Cover EVERY included item from the inventory at least once (reference exact targetItemIds and targetLabels).
4. Write instructions as concrete physical actions ("Pick up the navy coffee mug and place it beside the sink", NOT "Deal with dishes").
5. Every step MUST include a clear, OCD-friendly "stoppingRule" that explicitly tells the brain when to stop so perfectionism or rabbit-holes do not take over (e.g., "Stop once the stack is in the tote—do not open envelopes right now.").
6. Every step MUST include a brief, grounded "permissionNudge" (max 12 words, e.g. "Roughly folded is completely fine right now.").
7. Keep estimatedSeconds realistic (20 to 120 seconds).
8. Generate between 6 and 18 steps depending on how many items there are. Never cram everything into 3 giant vague steps.`,
    input: `${granularityRule}
${energyRule}
${goalRule}

Categorized inventory JSON:
${JSON.stringify(inputPayload, null, 2)}`,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Unique step ID like "step-1".' },
            title: { type: 'string', description: 'Short direct action headline, 3 to 7 words.' },
            instruction: {
              type: 'string',
              description: 'Exact single physical action referencing the specific item/location. 1 to 2 short sentences.',
            },
            categoryId: { type: 'string', description: 'Matching category id from the inventory.' },
            phase: {
              type: 'string',
              description: 'One of: "Prep", "Quick Clear", "Sort", "Finish".',
            },
            targetItemIds: {
              type: 'array',
              items: { type: 'string' },
              description: 'Exact item id(s) from the inventory that this step moves (empty array allowed only for Prep/Finish).',
            },
            targetLabels: {
              type: 'array',
              items: { type: 'string' },
              description: 'Short readable item name(s) touched in this step.',
            },
            estimatedSeconds: {
              type: 'integer',
              description: 'Honest duration in seconds (20 to 120).',
            },
            stoppingRule: {
              type: 'string',
              description: 'Explicit stopping boundary preventing over-cleaning or reading mail mid-sort.',
            },
            permissionNudge: {
              type: 'string',
              description: 'Short grounded anti-perfectionism note (max 12 words).',
            },
          },
          required: [
            'id',
            'title',
            'instruction',
            'categoryId',
            'phase',
            'targetItemIds',
            'targetLabels',
            'estimatedSeconds',
            'stoppingRule',
            'permissionNudge',
          ],
        },
      },
    },
  });

  const rawSteps = safeJsonParse<RawMicroStep[]>(
    interaction.output_text,
    'Could not build the step-by-step checklist. Please try again.',
  );

  if (!Array.isArray(rawSteps) || rawSteps.length === 0) {
    throw new Error('The task breakdown engine returned an empty checklist.');
  }

  const validCatIds = new Set(analysis.categories.map((c) => c.id));
  const fallbackCat = analysis.categories[0]?.id || 'general';

  return rawSteps.map((step, idx) => {
    const matchedIds = Array.isArray(step.targetItemIds)
      ? step.targetItemIds.filter((id) => itemById.has(id))
      : [];
    const primarySpot = matchedIds.length > 0 ? itemById.get(matchedIds[0])?.spot : undefined;

    return {
      id: `step-${Date.now().toString(36)}-${idx + 1}`,
      title: String(step.title || `Step ${idx + 1}`).trim(),
      instruction: String(step.instruction || '').trim(),
      categoryId: validCatIds.has(step.categoryId) ? step.categoryId : fallbackCat,
      phase: (ALLOWED_PHASES.has(step.phase) ? step.phase : 'Sort') as
        | 'Prep'
        | 'Quick Clear'
        | 'Sort'
        | 'Finish',
      targetItemIds: matchedIds,
      targetLabels: Array.isArray(step.targetLabels)
        ? step.targetLabels.map((l) => String(l).trim()).filter(Boolean)
        : matchedIds.map((id) => itemById.get(id)!.name),
      estimatedSeconds: clamp(Math.round(step.estimatedSeconds || 45), 15, 180),
      stoppingRule: String(
        step.stoppingRule || 'Stop as soon as this item is set down in the spot.',
      ).trim(),
      permissionNudge: String(
        step.permissionNudge || 'Good enough right now is a real win.',
      ).trim(),
      spot: primarySpot,
      status: 'todo' as const,
    };
  });
}

export async function shrinkSingleStep(
  step: {
    title: string;
    instruction: string;
    stoppingRule: string;
    targetLabels: string[];
  },
  pileTitle: string,
  energy: 'low' | 'medium' | 'high',
) {
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: `You help someone with ADHD and OCD break one step that still feels too big into 3 to 4 absurdly tiny, frictionless micro-movements.
Each sub-step should take only 10 to 30 seconds and involve one tiny physical action (e.g. stand up, touch/grab one thing, put it down, stop).
Keep tone calm, plain, and zero-shame.`,
    input: `Pile: ${pileTitle}
Energy level: ${energy}
Step that feels too big: "${step.title}"
Original instruction: ${step.instruction}
Items involved: ${step.targetLabels.join(', ') || 'none specified'}
Stopping rule: ${step.stoppingRule}

Break this single step down into 3 or 4 ridiculously easy micro-steps.`,
    generation_config: {
      thinking_level: 'minimal',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            text: {
              type: 'string',
              description: 'Tiny 1-sentence physical micro-action.',
            },
            estimatedSeconds: {
              type: 'integer',
              description: '10 to 30 seconds.',
            },
          },
          required: ['id', 'text', 'estimatedSeconds'],
        },
      },
    },
  });

  const rawSubs = safeJsonParse<RawSubStep[]>(
    interaction.output_text,
    'Could not break this step down smaller. Please try again.',
  );

  if (!Array.isArray(rawSubs) || rawSubs.length === 0) {
    throw new Error('Could not generate smaller micro-steps.');
  }

  return rawSubs.slice(0, 5).map((sub, idx) => ({
    id: `sub-${Date.now().toString(36)}-${idx + 1}`,
    text: String(sub.text || '').trim(),
    estimatedSeconds: clamp(Math.round(sub.estimatedSeconds || 20), 5, 45),
    done: false,
  }));
}

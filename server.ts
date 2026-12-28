import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { analyzePileImage, generateMicroSteps, shrinkSingleStep } from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function formatApiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  const lower = message.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'API key error. Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit reached right now. Wait a moment and try again.',
    };
  }
  if (lower.includes('gemini_api_key is not configured')) {
    return { status: 500, message: message };
  }
  return { status: 500, message };
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-pile', async (req, res) => {
    try {
      const { imageBase64, mimeType, preferences } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
        res.status(400).json({ error: 'Please provide a valid photo to scan.' });
        return;
      }

      const safeMime =
        typeof mimeType === 'string' && ALLOWED_IMAGE_MIMES.has(mimeType)
          ? mimeType
          : 'image/jpeg';

      // Strip data URL prefix if client included it
      const pureBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

      const safePrefs = {
        energy:
          preferences?.energy === 'low' || preferences?.energy === 'high'
            ? preferences.energy
            : 'medium',
        goal:
          preferences?.goal === 'clear-surface' || preferences?.goal === 'full-reset'
            ? preferences.goal
            : 'sort-categories',
        granularity:
          preferences?.granularity === 'tiny-zone' ? 'tiny-zone' : 'single-item',
        userNote: typeof preferences?.userNote === 'string' ? preferences.userNote.slice(0, 300) : '',
      } as const;

      const analysis = await analyzePileImage(pureBase64, safeMime, safePrefs);
      res.json({ analysis });
    } catch (err) {
      const { status, message } = formatApiError(err);
      console.error('[api/analyze-pile]', err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/generate-steps', async (req, res) => {
    try {
      const { analysis, preferences } = req.body ?? {};

      if (!analysis || !Array.isArray(analysis.categories) || !Array.isArray(analysis.items)) {
        res.status(400).json({ error: 'Valid categorized item data is required.' });
        return;
      }

      const safePrefs = {
        energy:
          preferences?.energy === 'low' || preferences?.energy === 'high'
            ? preferences.energy
            : 'medium',
        goal:
          preferences?.goal === 'clear-surface' || preferences?.goal === 'full-reset'
            ? preferences.goal
            : 'sort-categories',
        granularity:
          preferences?.granularity === 'tiny-zone' ? 'tiny-zone' : 'single-item',
        userNote: typeof preferences?.userNote === 'string' ? preferences.userNote.slice(0, 300) : '',
      } as const;

      const steps = await generateMicroSteps(analysis, safePrefs);
      res.json({ steps });
    } catch (err) {
      const { status, message } = formatApiError(err);
      console.error('[api/generate-steps]', err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/shrink-step', async (req, res) => {
    try {
      const { step, pileTitle, energy } = req.body ?? {};
      if (!step || typeof step.title !== 'string') {
        res.status(400).json({ error: 'Valid step data is required.' });
        return;
      }

      const safeEnergy = energy === 'low' || energy === 'high' ? energy : 'medium';
      const subSteps = await shrinkSingleStep(
        {
          title: step.title,
          instruction: String(step.instruction || ''),
          stoppingRule: String(step.stoppingRule || ''),
          targetLabels: Array.isArray(step.targetLabels) ? step.targetLabels : [],
        },
        typeof pileTitle === 'string' ? pileTitle : 'Your Pile',
        safeEnergy,
      );
      res.json({ subSteps });
    } catch (err) {
      const { status, message } = formatApiError(err);
      console.error('[api/shrink-step]', err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Clearpile server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

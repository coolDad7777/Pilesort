import type {
  AnalyzePileRequest,
  GenerateStepsRequest,
  MicroStep,
  PileAnalysis,
  ShrinkStepRequest,
  SubStep,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : `Request failed (${res.status}). Please try again.`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export async function analyzePileApi(req: AnalyzePileRequest): Promise<PileAnalysis> {
  const data = await postJson<{ analysis: PileAnalysis }>('/api/analyze-pile', req);
  return data.analysis;
}

export async function generateStepsApi(req: GenerateStepsRequest): Promise<MicroStep[]> {
  const data = await postJson<{ steps: MicroStep[] }>('/api/generate-steps', req);
  return data.steps;
}

export async function shrinkStepApi(req: ShrinkStepRequest): Promise<SubStep[]> {
  const data = await postJson<{ subSteps: SubStep[] }>('/api/shrink-step', req);
  return data.subSteps;
}

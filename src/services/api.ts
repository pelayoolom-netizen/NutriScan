import type {
  AssistantMessage,
  ExternalFoodResult,
  Language,
  ScanAnalysisResult,
} from '../models/types';

export class ApiRequestError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function checkServerHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, aiConfigured: false };
    return await res.json();
  } catch {
    return { ok: false, aiConfigured: false };
  }
}

export async function analyzeMealImage(params: {
  imageBase64: string;
  mimeType: string;
  language: Language;
  notes?: string;
  dietaryPreferences?: string[];
  allergies?: string[];
  signal?: AbortSignal;
}): Promise<ScanAnalysisResult> {
  const res = await fetch('/api/gemini/analyze-meal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      imageBase64: params.imageBase64,
      mimeType: params.mimeType,
      language: params.language,
      notes: params.notes,
      dietaryPreferences: params.dietaryPreferences,
      allergies: params.allergies,
    }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(
      payload?.error || 'No se pudo analizar la fotografía.',
      res.status,
      payload?.code || 'ANALYZE_FAILED'
    );
  }
  return payload as ScanAnalysisResult;
}

export async function sendAssistantMessage(params: {
  messages: Array<Pick<AssistantMessage, 'role' | 'content'>>;
  language: Language;
  shareDiary: boolean;
  diarySummary?: string;
  signal?: AbortSignal;
}): Promise<string> {
  const res = await fetch('/api/gemini/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify(params),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(
      payload?.error || 'No se pudo obtener respuesta del asistente.',
      res.status,
      payload?.code || 'ASSISTANT_FAILED'
    );
  }
  return String(payload.reply || '');
}

export async function searchFoods(
  query: string,
  language: Language,
  signal?: AbortSignal
): Promise<{ results: ExternalFoodResult[]; error?: string }> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return { results: [] };

  const url = `/api/foods/search?q=${encodeURIComponent(trimmed)}&lang=${encodeURIComponent(language)}`;
  const res = await fetch(url, { signal });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      results: [],
      error: payload?.error || 'No se pudo consultar la base de alimentos.',
    };
  }
  return {
    results: Array.isArray(payload.results) ? payload.results : [],
  };
}

import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  NUTRITION_REFERENCE,
  checkEnergyCoherence,
  findReferenceFood,
  groundAndCalculateIngredient,
  searchReferenceFoods,
  sumIngredientMacros,
} from './src/utils/nutritionEngine.ts';
import type {
  CookingCategory,
  FoodItem,
  FoodState,
  HiddenIngredientSuggestion,
  Language,
} from './src/models/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const VALID_STATES = new Set<FoodState>(['raw', 'cooked', 'fried', 'dry', 'ready']);
const VALID_CATEGORIES = new Set<CookingCategory>([
  'grain',
  'pasta',
  'legume',
  'meat',
  'fish',
  'potato',
  'vegetable',
  'fat',
  'dairy',
  'sauce',
  'bread',
  'fruit',
  'other',
]);

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_AI = 24;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_AI) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('401') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: 'No se pudo autenticar con el servicio de IA. Revisa la clave GEMINI_API_KEY en Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'Se ha alcanzado temporalmente el límite de solicitudes de IA. Inténtalo de nuevo en unos instantes.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message: 'El modelo de análisis visual no está disponible en este momento.',
    };
  }
  return {
    status: 502,
    code: 'AI_ERROR',
    message: 'No se pudo completar el análisis con IA. Comprueba tu conexión e inténtalo de nuevo.',
  };
}

function safeNumber(val: unknown, fallback = 0, max = 50000): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, max);
}

const REFERENCE_KEYS_CATALOG = NUTRITION_REFERENCE.map(
  (r) => `${r.key} (${r.nameEs}, ${r.defaultState})`
).join('; ');

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiClient()),
    usdaConfigured: Boolean(process.env.USDA_API_KEY?.trim()),
    referenceCount: NUTRITION_REFERENCE.length,
  });
});

app.post('/api/gemini/analyze-meal', async (req: Request, res: Response) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Demasiadas solicitudes seguidas. Espera un minuto antes de volver a escanear.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio de análisis visual no tiene una clave GEMINI_API_KEY configurada en el servidor.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const body = req.body ?? {};
    const imageBase64Raw = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
    const mimeTypeRaw = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : 'image/jpeg';
    const language: Language = body.language === 'en' ? 'en' : 'es';
    const notes = typeof body.notes === 'string' ? body.notes.slice(0, 400).trim() : '';
    const dietPrefs = Array.isArray(body.dietaryPreferences)
      ? body.dietaryPreferences.filter((x: unknown) => typeof x === 'string').slice(0, 10).join(', ')
      : '';
    const allergies = Array.isArray(body.allergies)
      ? body.allergies.filter((x: unknown) => typeof x === 'string').slice(0, 10).join(', ')
      : '';

    const base64Clean = imageBase64Raw.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
    if (!base64Clean || base64Clean.length < 100) {
      res.status(400).json({ error: 'La imagen está vacía o no es válida.', code: 'INVALID_IMAGE' });
      return;
    }
    if (base64Clean.length > 8_500_000) {
      res.status(413).json({ error: 'La imagen supera el tamaño máximo permitido.', code: 'IMAGE_TOO_LARGE' });
      return;
    }

    const mimeType = ALLOWED_IMAGE_MIME.has(mimeTypeRaw)
      ? mimeTypeRaw === 'image/jpg'
        ? 'image/jpeg'
        : mimeTypeRaw
      : 'image/jpeg';

    const langLabel = language === 'en' ? 'English' : 'Spanish';

    // STAGE 1: Multimodal visual perception, Spanish cuisine decomposition,
    // raw/cooked state, portion range estimation, and hidden-ingredient hypotheses.
    // Stage 2 (deterministic BEDCA/USDA grounding & macro math) runs strictly in Node below.
    const systemInstruction = `You are Stage 1 of the NUTRISCAN V2 multimodal nutritional analysis system.
Respond strictly in ${langLabel}.

YOUR JOB:
1. Evaluate IMAGE QUALITY honestly ("good" | "fair" | "poor") for blur, lighting, angle, and occlusion.
2. Identify the dish and cooking method (e.g., a la plancha, frito, hervido, horneado, asado, estofado, crudo, mixto).
3. Pay special attention to SPANISH dishes and regional variants (tortilla de patata, paella, arroz con pollo, lentejas, garbanzos, cocido, macarrones con tomate, espaguetis a la boloñesa, filete de pollo, ternera, pescado, patatas fritas, ensaladas, bocadillos, embutidos, yogures, frutas, frutos secos, pan, quesos, platos caseros). Decompose composite dishes into individual visible ingredients—never collapse a multi-ingredient dish into one vague label!
4. Distinguish clearly for each ingredient:
   - status: "confirmed" (clearly visible), "probable" (strongly indicated by visual evidence), or "uncertain" (partially hidden/ambiguous).
   - NEVER invent ingredients just because they are traditional in a recipe.
   - state: "raw", "cooked", "fried", "dry", or "ready". Always respect cooked vs raw weight! (e.g. cooked rice/pasta on a plate weighs ~2.4–2.7x dry weight).
   - cookingCategory: one of grain, pasta, legume, meat, fish, potato, vegetable, fat, dairy, sauce, bread, fruit, other.
   - quantityGrams + minGrams + maxGrams: estimate realistic portion weights in grams using plate surface area, height/thickness, container scale reference, and food density. Give a wider min–max range whenever uncertain.
   - confidence ("high" | "medium" | "low") + short confidenceReason (e.g. "Claramente visible", "Parcialmente cubierto por salsa").
   - matchedReferenceKey: choose the EXACT key from this verified BEDCA/USDA catalog if and only if it truly matches the ingredient and state, otherwise leave empty string "":
     ${REFERENCE_KEYS_CATALOG}
   - per100gEstimate: provide realistic values per 100g (calories, protein, carbs, fat, saturatedFat, fiber, sugar, sodiumMg) in the ingredient's current state (cooked if cooked). Note: our math engine overrides these with BEDCA/USDA whenever matchedReferenceKey or name matches, and computes final totals strictly as (quantityGrams / 100) * per100g.
5. HIDDEN INGREDIENTS (DO NOT ADD TO items!):
   If oil used for cooking, butter, cream/nata, mayonnaise/aliño, sugar, grated/mixed cheese, flour/breading, or hidden sauces might materially change nutrition and are NOT clearly measurable visually, list up to 4 SHORT confirmation questions in hiddenIngredients (e.g. "¿La carne se ha cocinado con aceite de oliva?", "¿La ensalada lleva aliño de aceite?", "¿La salsa lleva nata?").
   Provide the matchedReferenceKey (e.g. "olive_oil", "butter", "heavy_cream", "mayonnaise", "sugar") and sensible defaultGrams (e.g. 10g oil, 15g sauce).
6. DISAMBIGUATION: If two nutritionally very different interpretations are visually plausible (e.g. whole vs plant milk, beef vs pork, fried vs roasted), provide one short disambiguationQuestion with 2-3 disambiguationOptions.
7. SAFETY: Never recommend weight loss, caloric deficits, restrictive diets, or medical diagnoses. Respect dietaryPreferences (${dietPrefs || 'none'}) and allergies (${allergies || 'none'}) only to flag potential visible allergens politely in allergyWarnings.
8. If no food is visible or image is too dark/blurry, set isFoodDetected=false, needsConfirmation=true, confidence="low", and explain clearly.`;

    const promptText = notes
      ? `Perform Stage 1 visual decomposition of this meal photo. User context: "${notes}".`
      : 'Perform Stage 1 visual decomposition of this meal photo: identify every visible food, state (raw/cooked), realistic weight range in grams, cooking method, confidence per item, and any hidden ingredient confirmation questions.';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      store: false,
      generation_config: {
        thinking_level: 'medium',
      },
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Clean,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            mealTitle: { type: 'string' },
            isFoodDetected: { type: 'boolean' },
            isSpanishDish: { type: 'boolean' },
            cookingMethod: { type: 'string' },
            imageQuality: { type: 'string', enum: ['good', 'fair', 'poor'] },
            imageQualityNote: { type: 'string' },
            scaleReference: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            needsConfirmation: { type: 'boolean' },
            estimationNote: { type: 'string' },
            disambiguationQuestion: { type: 'string' },
            disambiguationOptions: {
              type: 'array',
              items: { type: 'string' },
            },
            allergyWarnings: {
              type: 'array',
              items: { type: 'string' },
            },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  matchedReferenceKey: { type: 'string' },
                  status: { type: 'string', enum: ['confirmed', 'probable', 'uncertain'] },
                  state: { type: 'string', enum: ['raw', 'cooked', 'fried', 'dry', 'ready'] },
                  cookingCategory: {
                    type: 'string',
                    enum: [
                      'grain',
                      'pasta',
                      'legume',
                      'meat',
                      'fish',
                      'potato',
                      'vegetable',
                      'fat',
                      'dairy',
                      'sauce',
                      'bread',
                      'fruit',
                      'other',
                    ],
                  },
                  quantityGrams: { type: 'number' },
                  minGrams: { type: 'number' },
                  maxGrams: { type: 'number' },
                  confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                  confidenceReason: { type: 'string' },
                  visualNotes: { type: 'string' },
                  per100gEstimate: {
                    type: 'object',
                    properties: {
                      calories: { type: 'number' },
                      protein: { type: 'number' },
                      carbs: { type: 'number' },
                      fat: { type: 'number' },
                      saturatedFat: { type: 'number' },
                      fiber: { type: 'number' },
                      sugar: { type: 'number' },
                      sodiumMg: { type: 'number' },
                    },
                    required: ['calories', 'protein', 'carbs', 'fat', 'fiber'],
                  },
                },
                required: [
                  'name',
                  'status',
                  'state',
                  'cookingCategory',
                  'quantityGrams',
                  'confidence',
                  'per100gEstimate',
                ],
              },
            },
            hiddenIngredients: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  ingredientName: { type: 'string' },
                  matchedReferenceKey: { type: 'string' },
                  defaultGrams: { type: 'number' },
                  reason: { type: 'string' },
                  per100gEstimate: {
                    type: 'object',
                    properties: {
                      calories: { type: 'number' },
                      protein: { type: 'number' },
                      carbs: { type: 'number' },
                      fat: { type: 'number' },
                      saturatedFat: { type: 'number' },
                      fiber: { type: 'number' },
                      sugar: { type: 'number' },
                      sodiumMg: { type: 'number' },
                    },
                  },
                },
                required: ['question', 'ingredientName', 'defaultGrams'],
              },
            },
            micronutrients: {
              type: 'object',
              properties: {
                vitaminC: { type: 'string' },
                calcium: { type: 'string' },
                iron: { type: 'string' },
                potassium: { type: 'string' },
              },
            },
          },
          required: [
            'mealTitle',
            'isFoodDetected',
            'confidence',
            'needsConfirmation',
            'estimationNote',
            'items',
          ],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({
        error: 'El análisis no devolvió información estructurada. Vuelve a intentarlo.',
        code: 'EMPTY_RESPONSE',
      });
      return;
    }

    const parsed = JSON.parse(text);
    const nowId = Date.now();

    // STAGE 2: Deterministic BEDCA/USDA grounding & mathematical macro calculation
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items: FoodItem[] = rawItems.slice(0, 25).map((item: Record<string, unknown>, idx: number) => {
      const est = (item.per100gEstimate ?? {}) as Record<string, unknown>;
      const rawState = typeof item.state === 'string' && VALID_STATES.has(item.state as FoodState)
        ? (item.state as FoodState)
        : undefined;
      const rawCat = typeof item.cookingCategory === 'string' && VALID_CATEGORIES.has(item.cookingCategory as CookingCategory)
        ? (item.cookingCategory as CookingCategory)
        : undefined;

      return groundAndCalculateIngredient({
        id: `scan-${nowId}-${idx}`,
        name: typeof item.name === 'string' ? item.name : 'Alimento',
        matchedReferenceKey:
          typeof item.matchedReferenceKey === 'string' && item.matchedReferenceKey.trim()
            ? item.matchedReferenceKey.trim()
            : undefined,
        quantityGrams: safeNumber(item.quantityGrams, 100, 5000),
        minGrams: item.minGrams ? safeNumber(item.minGrams, 0, 5000) : undefined,
        maxGrams: item.maxGrams ? safeNumber(item.maxGrams, 0, 5000) : undefined,
        state: rawState,
        cookingCategory: rawCat,
        status:
          item.status === 'confirmed' || item.status === 'probable' || item.status === 'uncertain'
            ? item.status
            : 'probable',
        confidence:
          item.confidence === 'high' || item.confidence === 'medium' || item.confidence === 'low'
            ? item.confidence
            : 'medium',
        confidenceReason: typeof item.confidenceReason === 'string' ? item.confidenceReason : undefined,
        visualNotes: typeof item.visualNotes === 'string' ? item.visualNotes : undefined,
        per100gEstimate: {
          calories: safeNumber(est.calories, 0, 950),
          protein: safeNumber(est.protein, 0, 100),
          carbs: safeNumber(est.carbs, 0, 100),
          fat: safeNumber(est.fat, 0, 100),
          saturatedFat: safeNumber(est.saturatedFat, 0, 100),
          fiber: safeNumber(est.fiber, 0, 100),
          sugar: safeNumber(est.sugar, 0, 100),
          sodiumMg: safeNumber(est.sodiumMg, 0, 39000),
        },
      });
    });

    // Ground hidden ingredient suggestions (NOT added to totals yet!) and deduplicate by resolved name
    const rawHidden = Array.isArray(parsed.hiddenIngredients) ? parsed.hiddenIngredients : [];
    const seenHidden = new Set<string>();
    const hiddenIngredients: HiddenIngredientSuggestion[] = [];
    for (let idx = 0; idx < Math.min(rawHidden.length, 5); idx++) {
      const h = (rawHidden[idx] ?? {}) as Record<string, unknown>;
      const name =
        typeof h.ingredientName === 'string' && h.ingredientName.trim()
          ? h.ingredientName.trim().slice(0, 80)
          : 'Aceite de oliva';
      const refMatch = findReferenceFood(
        name,
        typeof h.matchedReferenceKey === 'string' ? h.matchedReferenceKey.trim() : undefined
      );
      const resolvedName = refMatch ? (language === 'en' ? refMatch.nameEn : refMatch.nameEs) : name;
      const dedupeKey = (refMatch?.key ?? resolvedName).toLowerCase();
      if (seenHidden.has(dedupeKey)) continue;
      seenHidden.add(dedupeKey);

      const est = (h.per100gEstimate ?? {}) as Record<string, unknown>;
      const per100g = refMatch
        ? { ...refMatch.per100g }
        : {
            calories: safeNumber(est.calories, 0, 950),
            protein: safeNumber(est.protein, 0, 100),
            carbs: safeNumber(est.carbs, 0, 100),
            fat: safeNumber(est.fat, 0, 100),
            saturatedFat: safeNumber(est.saturatedFat, 0, 100),
            fiber: safeNumber(est.fiber, 0, 100),
            sugar: safeNumber(est.sugar, 0, 100),
            sodiumMg: safeNumber(est.sodiumMg, 0, 39000),
          };
      hiddenIngredients.push({
        id: `hidden-${nowId}-${idx}`,
        question:
          typeof h.question === 'string' && h.question.trim()
            ? h.question.trim().slice(0, 180)
            : language === 'en'
              ? `Was ${name} added?`
              : `¿Lleva ${name.toLowerCase()}?`,
        ingredientName: resolvedName,
        defaultGrams: Math.max(1, Math.min(200, Math.round(safeNumber(h.defaultGrams, 10, 200)))),
        state: refMatch?.defaultState ?? 'ready',
        cookingCategory: refMatch?.category ?? 'other',
        per100g,
        nutritionSource: refMatch ? refMatch.source : 'ai_estimate',
        reason: typeof h.reason === 'string' ? h.reason.slice(0, 160) : undefined,
        decision: 'pending',
      });
    }

    // Strict mathematical sum of confirmed ingredients only
    const totals = sumIngredientMacros(items);
    const energyCheck = checkEnergyCoherence(totals, language);

    res.json({
      mealTitle:
        typeof parsed.mealTitle === 'string' && parsed.mealTitle.trim()
          ? parsed.mealTitle.trim().slice(0, 140)
          : language === 'en'
            ? 'Scanned meal'
            : 'Comida escaneada',
      isFoodDetected: Boolean(parsed.isFoodDetected),
      isSpanishDish: Boolean(parsed.isSpanishDish),
      cookingMethod: typeof parsed.cookingMethod === 'string' ? parsed.cookingMethod.slice(0, 80) : undefined,
      imageQuality:
        parsed.imageQuality === 'good' || parsed.imageQuality === 'fair' || parsed.imageQuality === 'poor'
          ? parsed.imageQuality
          : 'fair',
      imageQualityNote:
        typeof parsed.imageQualityNote === 'string' ? parsed.imageQualityNote.slice(0, 220) : undefined,
      scaleReference:
        typeof parsed.scaleReference === 'string' ? parsed.scaleReference.slice(0, 160) : undefined,
      confidence:
        parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
          ? parsed.confidence
          : 'medium',
      needsConfirmation: Boolean(parsed.needsConfirmation) || items.length === 0 || parsed.imageQuality === 'poor',
      estimationNote:
        typeof parsed.estimationNote === 'string' && parsed.estimationNote.trim()
          ? parsed.estimationNote.slice(0, 500)
          : language === 'en'
            ? 'Visual estimates calculated deterministically per ingredient. Adjust grams or confirm hidden ingredients to refine.'
            : 'Estimaciones visuales calculadas matemáticamente por ingrediente. Ajusta los gramos o confirma ingredientes no visibles.',
      disambiguationQuestion:
        typeof parsed.disambiguationQuestion === 'string' && parsed.disambiguationQuestion.trim()
          ? parsed.disambiguationQuestion.trim().slice(0, 220)
          : undefined,
      disambiguationOptions: Array.isArray(parsed.disambiguationOptions)
        ? parsed.disambiguationOptions.filter((x: unknown) => typeof x === 'string').slice(0, 4)
        : [],
      allergyWarnings: Array.isArray(parsed.allergyWarnings)
        ? parsed.allergyWarnings.filter((w: unknown) => typeof w === 'string').slice(0, 6)
        : [],
      hiddenIngredients,
      items,
      totals,
      energyCheck,
      micronutrients:
        parsed.micronutrients && typeof parsed.micronutrients === 'object'
          ? {
              vitaminC: String(parsed.micronutrients.vitaminC ?? ''),
              calcium: String(parsed.micronutrients.calcium ?? ''),
              iron: String(parsed.micronutrients.iron ?? ''),
              potassium: String(parsed.micronutrients.potassium ?? ''),
            }
          : undefined,
    });
  } catch (err) {
    console.error('[NUTRISCAN] analyze-meal V2 error:', err instanceof Error ? err.message : String(err));
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
  }
});

app.post('/api/gemini/assistant', async (req: Request, res: Response) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Has enviado muchos mensajes seguidos. Espera un momento e inténtalo de nuevo.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El asistente nutricional no tiene una clave GEMINI_API_KEY configurada en el servidor.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const body = req.body ?? {};
    const language = body.language === 'en' ? 'en' : 'es';
    const shareDiary = Boolean(body.shareDiary);
    const diaryContext =
      shareDiary && typeof body.diarySummary === 'string'
        ? body.diarySummary.slice(0, 3500)
        : '';
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = rawMessages
      .filter(
        (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant') &&
          typeof (m as { content?: string }).content === 'string'
      )
      .slice(-12);

    if (messages.length === 0) {
      res.status(400).json({ error: 'Escribe una pregunta para continuar.', code: 'EMPTY_PROMPT' });
      return;
    }

    const langLabel = language === 'en' ? 'English' : 'Spanish';
    const systemInstruction = `You are the NUTRISCAN educational nutrition assistant. Always reply in ${langLabel} with a warm, clear, concise tone suited for mobile reading.
You help users understand nutrients, food composition, Spanish and international dishes, balanced variety, meal combinations, and their logged diary (only when shared).
STRICT SAFETY BOUNDARIES:
- NEVER recommend restrictive diets, caloric deficits, intermittent fasting, rapid weight loss, or weight goals for minors (or weight goals in general).
- NEVER diagnose illnesses, interpret lab results, or replace a healthcare professional or registered dietitian.
- Always treat nutritional numbers from visual scans as approximate estimates.
- When asked about severe symptoms, eating disorders, allergies, or medical conditions, calmly encourage speaking with a qualified healthcare professional.
- Avoid markdown tables; prefer short paragraphs or brief bullet lists.
${diaryContext ? `\nAuthorized user diary context (use only for informational explanation):\n${diaryContext}` : '\nThe user has not shared diary context for this question.'}`;

    const inputSteps = messages.map((m: { role: 'user' | 'assistant'; content: string }) =>
      m.role === 'user'
        ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 1200) }] }
        : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 2000) }] }
    );

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: inputSteps,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'No se pudo generar una respuesta en este momento.',
        code: 'EMPTY_RESPONSE',
      });
      return;
    }

    res.json({ reply });
  } catch (err) {
    console.error('[NUTRISCAN] assistant error:', err instanceof Error ? err.message : String(err));
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
  }
});

app.get('/api/foods/search', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const lang: Language = req.query.lang === 'en' ? 'en' : 'es';

  if (q.length < 2) {
    res.json({ results: [], source: 'hybrid' });
    return;
  }
  if (q.length > 80) {
    res.status(400).json({ error: 'La búsqueda es demasiado larga.', code: 'INVALID_QUERY' });
    return;
  }

  // 1. Verified curated BEDCA / USDA reference matches (instant, authoritative)
  const localRefResults = searchReferenceFoods(q, lang).map((entry) => ({
    id: `ref-${entry.key}`,
    name: lang === 'en' ? entry.nameEn : entry.nameEs,
    brand: `${entry.source} · ${entry.defaultState === 'raw' ? (lang === 'en' ? 'raw' : 'crudo') : entry.defaultState === 'cooked' ? (lang === 'en' ? 'cooked' : 'cocinado') : entry.defaultState === 'fried' ? (lang === 'en' ? 'fried' : 'frito') : entry.defaultState === 'dry' ? (lang === 'en' ? 'dry' : 'en seco') : ''}`.replace(/ · $/, ''),
    servingSize: '100 g',
    imageUrl: '',
    source: entry.source,
    per100g: entry.per100g,
  }));

  // 2. Optional live USDA FoodData Central lookup (only when USDA_API_KEY env var is configured)
  const usdaResults: typeof localRefResults = [];
  const usdaKey = process.env.USDA_API_KEY?.trim();
  if (usdaKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const usdaUrl = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
      usdaUrl.searchParams.set('api_key', usdaKey);
      usdaUrl.searchParams.set('query', q);
      usdaUrl.searchParams.set('pageSize', '6');
      usdaUrl.searchParams.set('dataType', 'Foundation,SR Legacy');
      const usdaRes = await fetch(usdaUrl.toString(), { signal: controller.signal });
      clearTimeout(timeout);
      if (usdaRes.ok) {
        const usdaData = (await usdaRes.json()) as {
          foods?: Array<{
            fdcId?: number;
            description?: string;
            foodNutrients?: Array<{ nutrientName?: string; value?: number }>;
          }>;
        };
        const foods = Array.isArray(usdaData.foods) ? usdaData.foods : [];
        for (const f of foods) {
          const getN = (match: string) => {
            const hit = f.foodNutrients?.find((n) => n.nutrientName?.toLowerCase().includes(match));
            return safeNumber(hit?.value, 0, 30000);
          };
          if (!f.description) continue;
          usdaResults.push({
            id: `usda-${f.fdcId}`,
            name: f.description.slice(0, 120),
            brand: 'USDA FoodData Central',
            servingSize: '100 g',
            imageUrl: '',
            source: 'USDA',
            per100g: {
              calories: Math.round(getN('energy')),
              protein: Math.round(getN('protein') * 10) / 10,
              carbs: Math.round(getN('carbohydrate') * 10) / 10,
              fat: Math.round(getN('total lipid') * 10) / 10,
              saturatedFat: Math.round(getN('saturated') * 10) / 10,
              fiber: Math.round(getN('fiber') * 10) / 10,
              sugar: Math.round(getN('sugars') * 10) / 10,
              sodiumMg: Math.round(getN('sodium')),
            },
          });
        }
      }
    } catch {
      // Non-blocking: continue cleanly with BEDCA/Open Food Facts
    }
  }

  // 3. Live Open Food Facts query
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8500);
    const searchUrl = new URL('https://world.openfoodfacts.org/cgi/search.pl');
    searchUrl.searchParams.set('search_terms', q);
    searchUrl.searchParams.set('search_simple', '1');
    searchUrl.searchParams.set('action', 'process');
    searchUrl.searchParams.set('json', '1');
    searchUrl.searchParams.set('page_size', '14');
    searchUrl.searchParams.set(
      'fields',
      'code,product_name,product_name_es,product_name_en,brands,nutriments,serving_size,image_small_url'
    );

    const upstream = await fetch(searchUrl.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NUTRISCAN-PWA/2.0 (https://openfoodfacts.org integration)',
        Accept: 'application/json',
      },
    });
    clearTimeout(timeout);

    if (!upstream.ok) {
      res.json({
        results: [...localRefResults, ...usdaResults],
        source: 'hybrid',
        error:
          localRefResults.length === 0
            ? 'Open Food Facts no respondió correctamente. Puedes registrar el alimento manualmente.'
            : undefined,
      });
      return;
    }

    const data = (await upstream.json()) as {
      products?: Array<{
        code?: string;
        product_name?: string;
        product_name_es?: string;
        product_name_en?: string;
        brands?: string;
        serving_size?: string;
        image_small_url?: string;
        nutriments?: Record<string, unknown>;
      }>;
    };

    const products = Array.isArray(data.products) ? data.products : [];
    const offResults = products
      .map((p) => {
        const name =
          (lang === 'es' ? p.product_name_es || p.product_name : p.product_name_en || p.product_name) ||
          '';
        const cleanName = name.trim();
        if (!cleanName || !p.nutriments) return null;

        const n = p.nutriments;
        const kcal =
          safeNumber(n['energy-kcal_100g'], -1, 1200) >= 0
            ? safeNumber(n['energy-kcal_100g'], 0, 1200)
            : safeNumber(n['energy_100g'], 0, 5000) / 4.184;

        const imageUrl =
          typeof p.image_small_url === 'string' && p.image_small_url.startsWith('https://')
            ? p.image_small_url
            : '';

        const sodiumG = safeNumber(n['sodium_100g'], 0, 40);
        const saltG = safeNumber(n['salt_100g'], 0, 100);
        const sodiumMg = sodiumG > 0 ? Math.round(sodiumG * 1000) : Math.round(saltG * 400);

        return {
          id: `off-${String(p.code || cleanName).replace(/[^a-zA-Z0-9_-]/g, '')}`,
          name: cleanName.slice(0, 120),
          brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim().slice(0, 60) : '',
          servingSize: typeof p.serving_size === 'string' ? p.serving_size.slice(0, 40) : '100 g',
          imageUrl,
          source: 'openfoodfacts' as const,
          per100g: {
            calories: Math.round(kcal),
            protein: Math.round(safeNumber(n['proteins_100g'], 0, 100) * 10) / 10,
            carbs: Math.round(safeNumber(n['carbohydrates_100g'], 0, 100) * 10) / 10,
            fat: Math.round(safeNumber(n['fat_100g'], 0, 100) * 10) / 10,
            saturatedFat: Math.round(safeNumber(n['saturated-fat_100g'], 0, 100) * 10) / 10,
            fiber: Math.round(safeNumber(n['fiber_100g'], 0, 100) * 10) / 10,
            sugar: Math.round(safeNumber(n['sugars_100g'], 0, 100) * 10) / 10,
            sodiumMg: Math.min(sodiumMg, 10000),
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null && x.per100g.calories >= 0);

    res.json({
      results: [...localRefResults, ...usdaResults, ...offResults],
      source: 'hybrid',
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.json({
      results: [...localRefResults, ...usdaResults],
      source: 'hybrid',
      error:
        localRefResults.length === 0
          ? isAbort
            ? 'La búsqueda tardó demasiado. Inténtalo de nuevo o añade el alimento manualmente.'
            : 'Mostrando resultados sin conexión. Open Food Facts no está disponible ahora mismo.'
          : undefined,
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NUTRISCAN V2 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NUTRISCAN server:', err);
  process.exit(1);
});

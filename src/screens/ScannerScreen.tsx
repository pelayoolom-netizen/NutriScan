import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FoodPickerModal } from '../components/FoodPickerModal';
import { useApp } from '../context/AppContext';
import type {
  ExternalFoodResult,
  FoodItem,
  HiddenIngredientSuggestion,
  IngredientStatus,
  MealType,
  NutritionSource,
  ScanAnalysisResult,
} from '../models/types';
import { analyzeMealImage, ApiRequestError } from '../services/api';
import { confidenceLabel, mealTypeLabel } from '../utils/i18n';
import { generateId, optimizeImageToBase64 } from '../utils/nutrition';
import {
  canToggleRawCooked,
  checkEnergyCoherence,
  computeMacrosFromPer100g,
  convertFoodState,
  recalculateIngredient,
  sumIngredientMacros,
} from '../utils/nutritionEngine';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function sourceLabel(source: NutritionSource | undefined, isEn: boolean): string {
  switch (source) {
    case 'BEDCA':
      return 'BEDCA';
    case 'USDA':
      return 'USDA';
    case 'openfoodfacts':
      return 'Open Food Facts';
    case 'user':
      return isEn ? 'Manual' : 'Manual';
    case 'ai_estimate':
    default:
      return isEn ? 'AI est.' : 'Est. IA';
  }
}

function statusLabel(status: IngredientStatus | undefined, isEn: boolean): string {
  switch (status) {
    case 'confirmed':
      return isEn ? 'Confirmed' : 'Confirmado';
    case 'uncertain':
      return isEn ? 'Uncertain' : 'Incierto';
    case 'probable':
    default:
      return isEn ? 'Probable' : 'Probable';
  }
}

function imageQualityLabel(quality: 'good' | 'fair' | 'poor' | undefined, isEn: boolean): string {
  switch (quality) {
    case 'good':
      return isEn ? 'Good lighting' : 'Buena calidad';
    case 'poor':
      return isEn ? 'Low clarity' : 'Calidad baja';
    case 'fair':
    default:
      return isEn ? 'Fair clarity' : 'Calidad aceptable';
  }
}

export const ScannerScreen: React.FC = () => {
  const { profile, selectedDate, saveMeal, setActiveTab, showToast } = useApp();
  const isEn = profile.language === 'en';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [stage, setStage] = useState<'capture' | 'preview' | 'analyzing' | 'results' | 'error'>('capture');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [optimizedBase64, setOptimizedBase64] = useState<string | null>(null);
  const [userNote, setUserNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<ScanAnalysisResult | null>(null);
  const [editableTitle, setEditableTitle] = useState('');
  const [editableItems, setEditableItems] = useState<FoodItem[]>([]);
  const [hiddenItems, setHiddenItems] = useState<HiddenIngredientSuggestion[]>([]);
  const [selectedDisambiguation, setSelectedDisambiguation] = useState<string | null>(null);
  const [showNutritionDetails, setShowNutritionDetails] = useState(false);
  const [mealType, setMealType] = useState<MealType>(() => {
    const h = new Date().getHours();
    if (h < 11) return 'breakfast';
    if (h < 16) return 'lunch';
    if (h < 20) return 'snack';
    return 'dinner';
  });
  const [dateKey, setDateKey] = useState(selectedDate);
  const [saving, setSaving] = useState(false);

  // Food picker modal state (either replacing an existing item or adding a new one)
  const [pickerState, setPickerState] = useState<{
    open: boolean;
    mode: 'add' | 'replace';
    targetIdx?: number;
    initialQuery: string;
  }>({ open: false, mode: 'add', initialQuery: '' });

  // Quick manual entry fallback
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodKcal, setNewFoodKcal] = useState('');

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        isEn
          ? 'Camera is not available on this device. Choose a photo from your gallery.'
          : 'La cámara no está disponible aquí. Elige una foto desde tu galería.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 1280 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        isEn
          ? 'Camera permission denied. Upload a photo from your library below.'
          : 'No pudimos acceder a la cámara. Puedes subir una foto desde tu galería.'
      );
    }
  };

  useEffect(() => {
    if (stage === 'capture') {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // Abort any in-flight scan only when leaving the Scanner screen.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !cameraActive) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    try {
      const rawUrl = canvas.toDataURL('image/jpeg', 0.9);
      const opt = await optimizeImageToBase64(rawUrl, 1280, 0.82);
      setPreviewDataUrl(opt.dataUrl);
      setOptimizedBase64(opt.base64);
      setStage('preview');
    } catch {
      showToast(isEn ? 'Could not capture photo' : 'No se pudo capturar la fotografía', 'error');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isImageFile =
      file.type.startsWith('image/') ||
      (!file.type && /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name));
    if (!isImageFile) {
      showToast(isEn ? 'Please select an image file' : 'Selecciona un archivo de imagen', 'error');
      return;
    }
    try {
      const opt = await optimizeImageToBase64(file, 1280, 0.82);
      setPreviewDataUrl(opt.dataUrl);
      setOptimizedBase64(opt.base64);
      setStage('preview');
    } catch {
      showToast(isEn ? 'Could not process image' : 'No se pudo procesar la imagen', 'error');
    }
  };

  const runAnalysis = async (contextOverride?: string) => {
    if (!optimizedBase64) return;
    setErrorMsg(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStage('analyzing');

    const effectiveNotes = (contextOverride ?? userNote).trim();

    try {
      const result = await analyzeMealImage({
        imageBase64: optimizedBase64,
        mimeType: 'image/jpeg',
        language: profile.language,
        notes: effectiveNotes,
        dietaryPreferences: profile.dietaryPreferences,
        allergies: profile.allergies,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setAnalysis(result);
      setEditableTitle(result.mealTitle);
      setEditableItems(result.items);
      setHiddenItems(
        (result.hiddenIngredients || []).map((h) => ({ ...h, decision: 'pending' }))
      );
      setSelectedDisambiguation(null);
      setShowNutritionDetails(false);
      setStage('results');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStage('preview');
        return;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        setStage('preview');
        return;
      }
      const message =
        err instanceof ApiRequestError
          ? err.message
          : isEn
            ? 'Analysis failed. Check your connection and retry.'
            : 'No se pudo completar el análisis. Revisa tu conexión y reintenta.';
      setErrorMsg(message);
      setStage('error');
    }
  };

  const cancelAnalysis = () => {
    abortRef.current?.abort();
    setStage('preview');
  };

  const resetScanner = () => {
    abortRef.current?.abort();
    setPreviewDataUrl(null);
    setOptimizedBase64(null);
    setAnalysis(null);
    setEditableItems([]);
    setHiddenItems([]);
    setSelectedDisambiguation(null);
    setShowNutritionDetails(false);
    setEditableTitle('');
    setUserNote('');
    setErrorMsg(null);
    setStage('capture');
  };

  const setItemGramsExact = (idx: number, grams: number) => {
    const safe = Math.max(1, Math.min(5000, Math.round(grams)));
    setEditableItems((prev) =>
      prev.map((it, i) => (i === idx ? recalculateIngredient(it, safe) : it))
    );
  };

  const updateItemGrams = (idx: number, delta: number) => {
    setEditableItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? recalculateIngredient(it, Math.max(5, it.quantityGrams + delta))
          : it
      )
    );
  };

  const updateItemName = (idx: number, name: string) => {
    setEditableItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, name } : it))
    );
  };

  const toggleItemRawCooked = (idx: number) => {
    setEditableItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx || !canToggleRawCooked(it.cookingCategory)) return it;
        const isUncooked = it.state === 'raw' || it.state === 'dry';
        return convertFoodState(it, isUncooked ? 'cooked' : 'raw');
      })
    );
  };

  const removeItem = (idx: number) => {
    const removed = editableItems[idx];
    setEditableItems((prev) => prev.filter((_, i) => i !== idx));
    if (removed?.id.startsWith('hidden-')) {
      const hiddenId = removed.id.slice('hidden-'.length);
      setHiddenItems((prev) =>
        prev.map((h) => (h.id === hiddenId ? { ...h, decision: 'pending' } : h))
      );
    }
  };

  const handleHiddenDecision = (
    hidden: HiddenIngredientSuggestion,
    decision: 'added' | 'dismissed'
  ) => {
    const itemId = `hidden-${hidden.id}`;
    if (decision === 'added') {
      const macros = computeMacrosFromPer100g(hidden.per100g, hidden.defaultGrams);
      const newItem: FoodItem = {
        id: itemId,
        name: hidden.ingredientName,
        quantityGrams: hidden.defaultGrams,
        calories: macros.calories,
        protein: macros.protein,
        carbs: macros.carbs,
        fat: macros.fat,
        saturatedFat: macros.saturatedFat,
        fiber: macros.fiber,
        sugar: macros.sugar,
        sodiumMg: macros.sodiumMg,
        confidence: 'medium',
        status: 'confirmed',
        state: hidden.state,
        cookingCategory: hidden.cookingCategory,
        nutritionSource: hidden.nutritionSource,
        per100g: hidden.per100g,
        notes: hidden.reason,
      };
      setEditableItems((prev) =>
        prev.some((it) => it.id === itemId) ? prev : [...prev, newItem]
      );
      setHiddenItems((prev) =>
        prev.map((h) => (h.id === hidden.id ? { ...h, decision: 'added' } : h))
      );
    } else {
      setEditableItems((prev) => prev.filter((it) => it.id !== itemId));
      setHiddenItems((prev) =>
        prev.map((h) => (h.id === hidden.id ? { ...h, decision: 'dismissed' } : h))
      );
    }
  };

  const handlePickerSelect = (food: ExternalFoodResult) => {
    if (pickerState.mode === 'replace' && pickerState.targetIdx !== undefined) {
      const idx = pickerState.targetIdx;
      setEditableItems((prev) =>
        prev.map((it, i) => {
          if (i !== idx) return it;
          const grams = Math.max(1, it.quantityGrams);
          return recalculateIngredient(
            {
              ...it,
              name: food.name,
              per100g: food.per100g,
              nutritionSource: food.source,
              matchedReferenceKey: undefined,
              status: 'confirmed',
              confidence: 'high',
              confidenceReason: isEn
                ? `Selected from ${food.source === 'openfoodfacts' ? 'Open Food Facts' : food.source}`
                : `Seleccionado desde ${food.source === 'openfoodfacts' ? 'Open Food Facts' : food.source}`,
            },
            grams
          );
        })
      );
    } else {
      const grams = 100;
      const macros = computeMacrosFromPer100g(food.per100g, grams);
      setEditableItems((prev) => [
        ...prev,
        {
          id: generateId('item'),
          name: food.name,
          quantityGrams: grams,
          calories: macros.calories,
          protein: macros.protein,
          carbs: macros.carbs,
          fat: macros.fat,
          saturatedFat: macros.saturatedFat,
          fiber: macros.fiber,
          sugar: macros.sugar,
          sodiumMg: macros.sodiumMg,
          confidence: 'high',
          status: 'confirmed',
          state: 'ready',
          nutritionSource: food.source,
          per100g: food.per100g,
        },
      ]);
    }
  };

  const addMissingItem = () => {
    const clean = newFoodName.trim();
    if (!clean) return;
    const kcal = Math.max(0, Number(newFoodKcal) || 0);
    setEditableItems((prev) => [
      ...prev,
      {
        id: generateId('item'),
        name: clean,
        quantityGrams: 100,
        calories: Math.round(kcal),
        protein: 0,
        carbs: 0,
        fat: 0,
        saturatedFat: 0,
        fiber: 0,
        sugar: 0,
        sodiumMg: 0,
        confidence: 'manual',
        status: 'confirmed',
        state: 'ready',
        nutritionSource: 'user',
        per100g: {
          calories: Math.round(kcal),
          protein: 0,
          carbs: 0,
          fat: 0,
          saturatedFat: 0,
          fiber: 0,
          sugar: 0,
          sodiumMg: 0,
        },
      },
    ]);
    setNewFoodName('');
    setNewFoodKcal('');
  };

  const handleDisambiguationReanalyze = () => {
    if (!selectedDisambiguation) return;
    const nextNote = [userNote.trim(), selectedDisambiguation]
      .filter(Boolean)
      .join('. ');
    setUserNote(nextNote);
    void runAnalysis(nextNote);
  };

  const totals = useMemo(() => sumIngredientMacros(editableItems), [editableItems]);
  const energyCheck = useMemo(
    () => checkEnergyCoherence(totals, profile.language),
    [totals, profile.language]
  );

  const handleConfirmSave = async () => {
    if (editableItems.length === 0) {
      showToast(
        isEn ? 'Add at least one food item to save' : 'Añade al menos un alimento antes de guardar',
        'error'
      );
      return;
    }
    setSaving(true);
    try {
      const noteParts = [
        analysis?.cookingMethod
          ? `${isEn ? 'Cooking' : 'Preparación'}: ${analysis.cookingMethod}`
          : '',
        analysis?.estimationNote ?? '',
      ].filter(Boolean);
      await saveMeal({
        title: editableTitle.trim() || (isEn ? 'Scanned meal' : 'Comida escaneada'),
        dateKey,
        mealType,
        source: 'scan',
        confidence: analysis?.confidence ?? 'medium',
        notes: noteParts.join(' · ').slice(0, 600),
        items: editableItems,
        ...totals,
      });
      showToast(isEn ? 'Meal saved to diary' : 'Comida guardada en el diario', 'success');
      resetScanner();
      setActiveTab('home');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-28 lg:pb-10 overflow-x-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold truncate">
            {isEn ? 'AI Food Scanner' : 'Escáner con IA'}
          </h1>
          <p className="text-xs sm:text-sm text-[#8A8A94] dark:text-[#71717A]">
            {isEn
              ? 'Multi-stage vision + deterministic nutrition math'
              : 'Visión por etapas y cálculo nutricional determinista'}
          </p>
        </div>
        {stage !== 'capture' && (
          <button
            onClick={resetScanner}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isEn ? 'New scan' : 'Nuevo escaneo'}
          </button>
        )}
      </header>

      {/* CAPTURE STAGE */}
      {stage === 'capture' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <div className="relative aspect-[3/4] sm:aspect-[4/3] w-full rounded-3xl overflow-hidden bg-[#111113] flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
              />
              {cameraActive && (
                <div className="absolute inset-8 sm:inset-12 pointer-events-none">
                  <div className="absolute top-0 left-0 w-9 h-9 border-t-[3px] border-l-[3px] border-white/90 rounded-tl-2xl" />
                  <div className="absolute top-0 right-0 w-9 h-9 border-t-[3px] border-r-[3px] border-white/90 rounded-tr-2xl" />
                  <div className="absolute bottom-0 left-0 w-9 h-9 border-b-[3px] border-l-[3px] border-white/90 rounded-bl-2xl" />
                  <div className="absolute bottom-0 right-0 w-9 h-9 border-b-[3px] border-r-[3px] border-white/90 rounded-br-2xl" />
                </div>
              )}

              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center">
                    <Camera className="w-8 h-8 text-white/80" strokeWidth={1.6} />
                  </div>
                  <p className="text-sm text-white/80 max-w-xs leading-relaxed">
                    {cameraError || (isEn ? 'Starting camera...' : 'Iniciando cámara...')}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[48px] px-5 rounded-2xl bg-white text-[#111113] text-sm font-semibold inline-flex items-center gap-2 active:scale-95 transition-transform"
                  >
                    <ImagePlus className="w-4 h-4" />
                    {isEn ? 'Choose from gallery' : 'Elegir de la galería'}
                  </button>
                </div>
              )}

              {cameraActive && (
                <div className="absolute bottom-5 inset-x-0 flex items-center justify-center gap-8">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={isEn ? 'Open gallery' : 'Abrir galería'}
                    className="w-12 h-12 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center border border-white/20 active:scale-95 transition-transform"
                  >
                    <ImagePlus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCaptureFrame()}
                    aria-label={isEn ? 'Capture photo' : 'Tomar foto'}
                    className="w-[72px] h-[72px] rounded-full border-4 border-white bg-white/20 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform"
                  >
                    <span className="w-14 h-14 rounded-full bg-white block" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    aria-label={isEn ? 'Reload camera' : 'Reiniciar cámara'}
                    className="w-12 h-12 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center border border-white/20 active:scale-95 transition-transform"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="surface-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold">
                {isEn ? 'Tips for better estimates' : 'Consejos para una mejor estimación'}
              </h2>
              <ul className="text-sm text-[#5E5E66] dark:text-[#A1A1AA] space-y-2 leading-relaxed">
                <li>
                  {isEn
                    ? '1. Capture the whole plate from slightly above.'
                    : '1. Encuadra el plato completo desde arriba.'}
                </li>
                <li>
                  {isEn
                    ? '2. Include cutlery or glass as a scale reference.'
                    : '2. Incluye cubiertos o vaso como referencia de tamaño.'}
                </li>
                <li>
                  {isEn
                    ? '3. Confirm oils, sauces, and raw/cooked weights afterward.'
                    : '3. Confirma aceites, salsas y peso crudo/cocinado al final.'}
                </li>
              </ul>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-semibold inline-flex items-center justify-center gap-2 mt-2 active:scale-[0.98] transition-transform"
              >
                <ImagePlus className="w-4 h-4" />
                {isEn ? 'Upload photo from gallery' : 'Subir foto de la galería'}
              </button>
            </div>

            <p className="text-xs text-[#8A8A94] dark:text-[#71717A] px-2 leading-relaxed">
              {isEn
                ? 'Photos are sent to the server only when you confirm analysis and are not stored permanently in your cloud database.'
                : 'Las fotos se envían al servidor solo al confirmar el análisis y no se guardan permanentemente en la base de datos.'}
            </p>
          </div>
        </div>
      )}

      {/* PREVIEW STAGE */}
      {stage === 'preview' && previewDataUrl && (
        <div className="max-w-xl mx-auto space-y-5 animate-fade-up">
          <div className="aspect-[4/3] rounded-3xl overflow-hidden bg-[#EFEEEA] dark:bg-[#17171B]">
            <img
              src={previewDataUrl}
              alt="Meal preview"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="surface-card rounded-3xl p-5 space-y-4">
            <div>
              <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn
                  ? 'Optional context (ingredients, oil, cooking method)'
                  : 'Contexto opcional (ingredientes, aceite, cocción)'}
              </label>
              <input
                type="text"
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                maxLength={300}
                placeholder={
                  isEn
                    ? 'e.g. Tortilla with onion, olive oil, medium slice'
                    : 'Ej. Tortilla con cebolla, 1 cda aceite de oliva'
                }
                className="mt-1.5 w-full min-h-[48px] px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#111113]/20 dark:focus:ring-white/25"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={resetScanner}
                className="min-h-[48px] px-5 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-medium active:scale-95 transition-transform"
              >
                {isEn ? 'Retake' : 'Repetir'}
              </button>
              <button
                type="button"
                onClick={() => void runAnalysis()}
                className="flex-1 min-h-[48px] rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold active:scale-[0.98] transition-transform"
              >
                {isEn ? 'Analyze meal with AI' : 'Analizar comida con IA'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ANALYZING STAGE */}
      {stage === 'analyzing' && previewDataUrl && (
        <div className="max-w-md mx-auto surface-card rounded-3xl p-6 text-center space-y-5 animate-fade-up">
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#111113]">
            <img
              src={previewDataUrl}
              alt="Analyzing meal"
              className="w-full h-full object-cover opacity-55"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-white/95 text-[#111113] flex items-center justify-center shadow-lg">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold">
              {isEn ? 'Analyzing your plate...' : 'Analizando tu plato...'}
            </h2>
            <p className="text-xs text-[#8A8A94] dark:text-[#71717A] leading-relaxed">
              {isEn
                ? 'Stage 1: identifying ingredients, cooking method, and portion ranges. Stage 2: matching BEDCA/USDA references and computing exact macros.'
                : 'Etapa 1: identificando ingredientes, cocción y rangos de peso. Etapa 2: contrastando referencias BEDCA/USDA y calculando macros exactos.'}
            </p>
          </div>
          <button
            type="button"
            onClick={cancelAnalysis}
            className="min-h-[44px] px-6 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-medium inline-flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            {isEn ? 'Cancel' : 'Cancelar'}
          </button>
        </div>
      )}

      {/* ERROR STAGE */}
      {stage === 'error' && (
        <div className="max-w-md mx-auto surface-card rounded-3xl p-6 text-center space-y-4 animate-fade-up">
          <div className="w-12 h-12 rounded-2xl bg-[#D95E50]/15 text-[#D95E50] mx-auto flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold">
              {isEn ? 'Could not analyze photo' : 'No se pudo analizar la foto'}
            </h2>
            <p className="text-sm text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
              {errorMsg}
            </p>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={resetScanner}
              className="flex-1 min-h-[48px] rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-medium"
            >
              {isEn ? 'Choose another' : 'Otra foto'}
            </button>
            <button
              type="button"
              onClick={() => void runAnalysis()}
              className="flex-1 min-h-[48px] rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold"
            >
              {isEn ? 'Retry' : 'Reintentar'}
            </button>
          </div>
        </div>
      )}

      {/* RESULTS & CORRECTION STAGE */}
      {stage === 'results' && analysis && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-up">
          {/* LEFT COLUMN: Photo + Totals + Quality/Warnings + Hidden Ingredients */}
          <div className="lg:col-span-5 space-y-4">
            {previewDataUrl && (
              <div className="aspect-[4/3] rounded-3xl overflow-hidden bg-[#EFEEEA] dark:bg-[#17171B]">
                <img
                  src={previewDataUrl}
                  alt={editableTitle}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            {/* Totals & Atwater Coherence Card */}
            <div className="surface-card rounded-3xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium text-[#8A8A94] dark:text-[#71717A]">
                    {[
                      confidenceLabel(analysis.confidence, profile.language),
                      analysis.imageQuality
                        ? imageQualityLabel(analysis.imageQuality, isEn)
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {(analysis.cookingMethod || analysis.scaleReference) && (
                    <p className="text-xs text-[#5E5E66] dark:text-[#A1A1AA] truncate">
                      {[analysis.cookingMethod, analysis.scaleReference]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <span className="font-display text-2xl font-bold tabular-nums whitespace-nowrap">
                  ~{Math.round(totals.calories)} kcal
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center pt-1">
                <div>
                  <p className="text-xs text-[#D95E50] font-semibold">
                    {isEn ? 'Prot' : 'Prot'}
                  </p>
                  <p className="text-sm font-bold tabular-nums">{Math.round(totals.protein)}g</p>
                </div>
                <div>
                  <p className="text-xs text-[#D48A3B] font-semibold">
                    {isEn ? 'Carbs' : 'Carbs'}
                  </p>
                  <p className="text-sm font-bold tabular-nums">{Math.round(totals.carbs)}g</p>
                </div>
                <div>
                  <p className="text-xs text-[#4D7FBF] font-semibold">
                    {isEn ? 'Fat' : 'Grasa'}
                  </p>
                  <p className="text-sm font-bold tabular-nums">{Math.round(totals.fat)}g</p>
                </div>
                <div>
                  <p className="text-xs text-[#4D8C6D] font-semibold">
                    {isEn ? 'Fiber' : 'Fibra'}
                  </p>
                  <p className="text-sm font-bold tabular-nums">{Math.round(totals.fiber)}g</p>
                </div>
              </div>

              {/* Expandable detail nutrients + Atwater */}
              <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.07] space-y-2">
                <button
                  type="button"
                  onClick={() => setShowNutritionDetails((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA] min-h-[32px]"
                >
                  <span>
                    {isEn
                      ? 'Saturated fat, sugar, sodium & details'
                      : 'Grasas saturadas, azúcar, sodio y micronutrientes'}
                  </span>
                  {showNutritionDetails ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>

                {showNutritionDetails && (
                  <div className="space-y-2 pb-1 text-xs text-[#5E5E66] dark:text-[#A1A1AA]">
                    <div className="grid grid-cols-3 gap-2 tabular-nums">
                      <div>
                        <p className="text-[11px] text-[#8A8A94]">
                          {isEn ? 'Sat. fat' : 'Saturadas'}
                        </p>
                        <p className="font-semibold text-[#111113] dark:text-white">
                          {(totals.saturatedFat ?? 0).toFixed(1)} g
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8A8A94]">
                          {isEn ? 'Sugar' : 'Azúcares'}
                        </p>
                        <p className="font-semibold text-[#111113] dark:text-white">
                          {totals.sugar.toFixed(1)} g
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#8A8A94]">
                          {isEn ? 'Sodium' : 'Sodio'}
                        </p>
                        <p className="font-semibold text-[#111113] dark:text-white">
                          {Math.round(totals.sodiumMg)} mg
                        </p>
                      </div>
                    </div>

                    {analysis.micronutrients &&
                      (analysis.micronutrients.vitaminC ||
                        analysis.micronutrients.calcium ||
                        analysis.micronutrients.iron ||
                        analysis.micronutrients.potassium) && (
                        <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]">
                          {analysis.micronutrients.vitaminC && (
                            <span>Vit. C: {analysis.micronutrients.vitaminC}</span>
                          )}
                          {analysis.micronutrients.calcium && (
                            <span>
                              {isEn ? 'Calcium' : 'Calcio'}: {analysis.micronutrients.calcium}
                            </span>
                          )}
                          {analysis.micronutrients.iron && (
                            <span>
                              {isEn ? 'Iron' : 'Hierro'}: {analysis.micronutrients.iron}
                            </span>
                          )}
                          {analysis.micronutrients.potassium && (
                            <span>
                              {isEn ? 'Potassium' : 'Potasio'}: {analysis.micronutrients.potassium}
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                )}

                {energyCheck.note && (
                  <p
                    className={`text-[11px] leading-relaxed ${
                      energyCheck.isCoherent
                        ? 'text-[#4D8C6D]'
                        : 'text-[#C46B2E]'
                    }`}
                  >
                    {energyCheck.note}
                  </p>
                )}
              </div>
            </div>

            {/* Image quality warning */}
            {(analysis.imageQuality === 'fair' || analysis.imageQuality === 'poor') &&
              analysis.imageQualityNote && (
                <div className="surface-card rounded-2xl p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#D48A3B] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                    {analysis.imageQualityNote}
                  </p>
                </div>
              )}

            {/* Disambiguation Card */}
            {analysis.disambiguationQuestion &&
              analysis.disambiguationOptions &&
              analysis.disambiguationOptions.length > 0 && (
                <div className="surface-card rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#111113] dark:text-white leading-relaxed">
                    {analysis.disambiguationQuestion}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.disambiguationOptions.map((opt) => {
                      const active = selectedDisambiguation === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSelectedDisambiguation(active ? null : opt)}
                          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium transition-colors text-left ${
                            active
                              ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
                              : 'bg-[#F7F7F5] dark:bg-[#222228] text-[#111113] dark:text-white'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selectedDisambiguation && (
                    <button
                      type="button"
                      onClick={handleDisambiguationReanalyze}
                      className="w-full min-h-[44px] rounded-xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold"
                    >
                      {isEn
                        ? 'Re-analyze with this clarification'
                        : 'Reanalizar con esta aclaración'}
                    </button>
                  )}
                </div>
              )}

            {/* Confirmation / Non-food warning */}
            {analysis.needsConfirmation && !analysis.disambiguationQuestion && (
              <div className="surface-card rounded-2xl p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#D48A3B] shrink-0 mt-0.5" />
                <p className="text-xs text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                  {analysis.isFoodDetected
                    ? isEn
                      ? 'Some items look ambiguous. Review the detected foods and adjust grams before saving.'
                      : 'Algunos elementos no se distinguen con claridad. Revisa y ajusta los gramos antes de guardar.'
                    : isEn
                      ? 'No food could be confidently recognized in this image. Retry with a clearer photo or add items manually.'
                      : 'No se reconoció comida con suficiente seguridad. Prueba con otra foto o añade los alimentos manualmente.'}
                </p>
              </div>
            )}

            {/* Hidden ingredients confirmation cards (NEVER auto-added) */}
            {hiddenItems.length > 0 && (
              <div className="surface-card rounded-2xl p-4 space-y-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#111113] dark:text-white">
                    {isEn ? 'Possible hidden ingredients' : 'Posibles ingredientes ocultos'}
                  </p>
                  <p className="text-[11px] text-[#8A8A94]">
                    {isEn
                      ? 'Not included automatically. Confirm only if present.'
                      : 'No se han sumado automáticamente. Confírmalos solo si lleva.'}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {hiddenItems.map((h) => {
                    const est = computeMacrosFromPer100g(h.per100g, h.defaultGrams);
                    const isAdded = h.decision === 'added';
                    const isDismissed = h.decision === 'dismissed';
                    return (
                      <div
                        key={h.id}
                        className={`p-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] space-y-2 transition-opacity ${
                          isDismissed ? 'opacity-55' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium leading-relaxed">{h.question}</p>
                          <span className="text-[11px] font-semibold tabular-nums whitespace-nowrap text-[#5E5E66] dark:text-[#A1A1AA]">
                            +{est.calories} kcal
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8A8A94] tabular-nums">
                          {h.ingredientName} · {h.defaultGrams} g · {sourceLabel(h.nutritionSource, isEn)}
                        </p>
                        <div className="flex items-center gap-2">
                          {isAdded ? (
                            <button
                              type="button"
                              onClick={() => handleHiddenDecision(h, 'dismissed')}
                              className="min-h-[38px] px-3 rounded-xl bg-[#4D8C6D]/15 text-[#4D8C6D] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {isEn ? 'Added (tap to remove)' : 'Añadido (quitar)'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleHiddenDecision(h, 'added')}
                                className="min-h-[38px] px-3.5 rounded-xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold"
                              >
                                {isEn ? 'Yes, add' : 'Sí, añadir'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleHiddenDecision(h, 'dismissed')}
                                className="min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-[#17171B] text-[#5E5E66] dark:text-[#A1A1AA] text-xs font-medium"
                              >
                                {isDismissed
                                  ? isEn
                                    ? 'Ignored'
                                    : 'Descartado'
                                  : isEn
                                    ? 'No'
                                    : 'No'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Allergy warnings */}
            {analysis.allergyWarnings.length > 0 && (
              <div className="surface-card rounded-2xl p-4 space-y-1">
                <p className="text-xs font-semibold text-[#D95E50]">
                  {isEn ? 'Possible allergen note' : 'Aviso orientativo de alérgenos'}
                </p>
                <p className="text-xs text-[#5E5E66] dark:text-[#A1A1AA]">
                  {analysis.allergyWarnings.join(' · ')}
                </p>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Editable title, meal slot, ingredient cards, add & save */}
          <div className="lg:col-span-7 space-y-4">
            <div className="surface-card rounded-3xl p-4 sm:p-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn ? 'Meal title' : 'Nombre del plato'}
                </label>
                <input
                  type="text"
                  value={editableTitle}
                  onChange={(e) => setEditableTitle(e.target.value)}
                  maxLength={140}
                  className="mt-1.5 w-full min-h-[48px] px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-[15px] font-medium focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                    {isEn ? 'Date' : 'Fecha'}
                  </label>
                  <input
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] px-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                    {isEn ? 'Meal type' : 'Tipo de comida'}
                  </label>
                  <div className="grid grid-cols-4 gap-1 mt-1.5 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
                    {MEAL_TYPES.map((mt) => (
                      <button
                        key={mt}
                        type="button"
                        onClick={() => setMealType(mt)}
                        className={`min-h-[38px] rounded-xl text-[11px] font-medium transition-colors truncate px-1 ${
                          mealType === mt
                            ? 'bg-white dark:bg-[#17171B] text-[#111113] dark:text-white shadow-sm'
                            : 'text-[#5E5E66] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {mealTypeLabel(mt, profile.language)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Detected ingredients list */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                    {isEn
                      ? 'Ingredients (edit grams, state, or swap from database)'
                      : 'Ingredientes (edita gramos, estado o sustituye desde base de datos)'}
                  </p>
                </div>

                {editableItems.length === 0 ? (
                  <p className="text-xs text-[#8A8A94] py-6 text-center">
                    {isEn
                      ? 'No ingredients yet. Search the database or add one manually below.'
                      : 'Aún no hay ingredientes. Busca en la base de datos o añade uno manualmente.'}
                  </p>
                ) : (
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                    {editableItems.map((item, idx) => {
                      const canToggleState = canToggleRawCooked(item.cookingCategory);
                      const isUncooked = item.state === 'raw' || item.state === 'dry';
                      const hasRange =
                        item.minGrams !== undefined &&
                        item.maxGrams !== undefined &&
                        item.maxGrams > item.minGrams;
                      return (
                        <div key={item.id} className="py-3.5 space-y-2.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateItemName(idx, e.target.value)}
                              className="flex-1 min-w-0 bg-transparent text-base sm:text-sm font-semibold focus:outline-none"
                            />
                            <span className="text-xs font-semibold tabular-nums whitespace-nowrap shrink-0">
                              ~{Math.round(item.calories)} kcal
                            </span>
                            <button
                              type="button"
                              onClick={() => removeItem(idx)}
                              aria-label={isEn ? 'Remove food' : 'Eliminar alimento'}
                              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#8A8A94] hover:text-[#D95E50] shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Quiet metadata line */}
                          <p className="text-[11px] text-[#8A8A94] dark:text-[#71717A] leading-relaxed">
                            {[
                              statusLabel(item.status, isEn),
                              sourceLabel(item.nutritionSource, isEn),
                              hasRange
                                ? `${isEn ? 'Est. range' : 'Rango aprox.'} ${item.minGrams}–${item.maxGrams} g`
                                : '',
                              item.confidenceReason ?? '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>

                          {/* Macros line */}
                          <p className="text-xs text-[#5E5E66] dark:text-[#A1A1AA] tabular-nums">
                            P {Math.round(item.protein)}g · C {Math.round(item.carbs)}g · G{' '}
                            {Math.round(item.fat)}g · F {Math.round(item.fiber)}g
                          </p>

                          {/* Controls row: wraps neatly on 375px */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {canToggleState && (
                                <button
                                  type="button"
                                  onClick={() => toggleItemRawCooked(idx)}
                                  className="min-h-[40px] px-3 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium text-[#111113] dark:text-white active:scale-95 transition-transform"
                                >
                                  {isUncooked
                                    ? isEn
                                      ? 'Raw'
                                      : 'Crudo'
                                    : isEn
                                      ? 'Cooked'
                                      : 'Cocinado'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setPickerState({
                                    open: true,
                                    mode: 'replace',
                                    targetIdx: idx,
                                    initialQuery: item.name,
                                  })
                                }
                                className="min-h-[40px] px-3 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA] inline-flex items-center gap-1.5 active:scale-95 transition-transform"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                                {isEn ? 'Swap' : 'Sustituir'}
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => updateItemGrams(idx, -10)}
                                aria-label={isEn ? 'Subtract 10g' : 'Restar 10g'}
                                className="min-w-[40px] min-h-[40px] rounded-full bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center text-[#111113] dark:text-white active:scale-95"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <div className="relative w-20">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={1}
                                  max={5000}
                                  value={Math.round(item.quantityGrams)}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val) && val > 0) {
                                      setItemGramsExact(idx, val);
                                    }
                                  }}
                                  aria-label={isEn ? 'Grams' : 'Gramos'}
                                  className="w-full min-h-[40px] px-2 pr-6 rounded-xl bg-[#F7F7F5] dark:bg-[#222228] text-center text-base sm:text-xs font-semibold tabular-nums focus:outline-none"
                                />
                                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#8A8A94]">
                                  g
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateItemGrams(idx, 10)}
                                aria-label={isEn ? 'Add 10g' : 'Sumar 10g'}
                                className="min-w-[40px] min-h-[40px] rounded-full bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center text-[#111113] dark:text-white active:scale-95"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add from database + quick manual fallback */}
                <div className="pt-3 space-y-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPickerState({ open: true, mode: 'add', initialQuery: '' })
                    }
                    className="w-full min-h-[44px] px-4 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                  >
                    <Search className="w-4 h-4" />
                    {isEn
                      ? 'Add ingredient from BEDCA / USDA / Open Food Facts'
                      : 'Añadir desde BEDCA / USDA / Open Food Facts'}
                  </button>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newFoodName}
                      onChange={(e) => setNewFoodName(e.target.value)}
                      placeholder={
                        isEn ? 'Or add manually...' : 'O añadir manualmente...'
                      }
                      className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-xs focus:outline-none"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      value={newFoodKcal}
                      onChange={(e) => setNewFoodKcal(e.target.value)}
                      placeholder="kcal"
                      className="w-20 min-h-[44px] px-2.5 rounded-xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-xs tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addMissingItem}
                      aria-label={isEn ? 'Add manual item' : 'Añadir alimento manual'}
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-semibold shrink-0 flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {analysis.estimationNote && (
                <p className="text-xs text-[#8A8A94] dark:text-[#71717A] pt-2 leading-relaxed">
                  {analysis.estimationNote}
                </p>
              )}

              <div className="flex items-center gap-3 pt-2 pb-safe">
                <button
                  type="button"
                  onClick={resetScanner}
                  className="min-h-[50px] px-5 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-medium shrink-0"
                >
                  {isEn ? 'Discard' : 'Descartar'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmSave()}
                  className="flex-1 min-h-[50px] rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  {saving
                    ? isEn
                      ? 'Saving...'
                      : 'Guardando...'
                    : isEn
                      ? 'Confirm & save meal'
                      : 'Confirmar y guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <FoodPickerModal
        open={pickerState.open}
        language={profile.language}
        initialQuery={pickerState.initialQuery}
        title={
          pickerState.mode === 'replace'
            ? isEn
              ? 'Replace ingredient'
              : 'Sustituir ingrediente'
            : isEn
              ? 'Add ingredient'
              : 'Añadir ingrediente'
        }
        onClose={() => setPickerState((prev) => ({ ...prev, open: false }))}
        onSelect={handlePickerSelect}
      />
    </div>
  );
};

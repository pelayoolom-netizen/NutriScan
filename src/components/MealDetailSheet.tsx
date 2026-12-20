import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Minus, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  ExternalFoodResult,
  FoodItem,
  Language,
  MealRecord,
  MealType,
  NutritionSource,
} from '../models/types';
import { confidenceLabel, mealTypeLabel } from '../utils/i18n';
import { generateId } from '../utils/nutrition';
import {
  canToggleRawCooked,
  checkEnergyCoherence,
  computeMacrosFromPer100g,
  convertFoodState,
  recalculateIngredient,
  sumIngredientMacros,
} from '../utils/nutritionEngine';
import { FoodPickerModal } from './FoodPickerModal';

interface Props {
  meal: MealRecord | null;
  language: Language;
  onClose: () => void;
  onSave: (updated: MealRecord) => Promise<void>;
  onDelete: (mealId: string) => Promise<void>;
}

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

export const MealDetailSheet: React.FC<Props> = ({
  meal,
  language,
  onClose,
  onSave,
  onDelete,
}) => {
  const isEn = language === 'en';
  const [title, setTitle] = useState('');
  const [dateKey, setDateKey] = useState('');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<FoodItem[]>([]);
  const [calories, setCalories] = useState(0);
  const [protein, setProtein] = useState(0);
  const [carbs, setCarbs] = useState(0);
  const [fat, setFat] = useState(0);
  const [saturatedFat, setSaturatedFat] = useState(0);
  const [fiber, setFiber] = useState(0);
  const [sugar, setSugar] = useState(0);
  const [sodiumMg, setSodiumMg] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [pickerState, setPickerState] = useState<{
    open: boolean;
    mode: 'add' | 'replace';
    targetIdx?: number;
    initialQuery: string;
  }>({ open: false, mode: 'add', initialQuery: '' });

  useEffect(() => {
    if (!meal) return;
    setTitle(meal.title);
    setDateKey(meal.dateKey);
    setMealType(meal.mealType);
    setNotes(meal.notes);
    setItems(meal.items || []);
    setCalories(meal.calories);
    setProtein(meal.protein);
    setCarbs(meal.carbs);
    setFat(meal.fat);
    setSaturatedFat(meal.saturatedFat ?? 0);
    setFiber(meal.fiber);
    setSugar(meal.sugar ?? 0);
    setSodiumMg(meal.sodiumMg ?? 0);
    setConfirmDelete(false);
  }, [meal]);

  const applyTotals = (nextItems: FoodItem[]) => {
    const totals = sumIngredientMacros(nextItems);
    setCalories(totals.calories);
    setProtein(totals.protein);
    setCarbs(totals.carbs);
    setFat(totals.fat);
    setSaturatedFat(totals.saturatedFat ?? 0);
    setFiber(totals.fiber);
    setSugar(totals.sugar);
    setSodiumMg(totals.sodiumMg);
  };

  const energyCheck = useMemo(
    () =>
      checkEnergyCoherence(
        { calories, protein, carbs, fat, fiber, sugar, sodiumMg, saturatedFat },
        language
      ),
    [calories, protein, carbs, fat, fiber, sugar, sodiumMg, saturatedFat, language]
  );

  if (!meal) return null;

  const setItemGramsExact = (idx: number, grams: number) => {
    const safe = Math.max(1, Math.min(5000, Math.round(grams)));
    setItems((prev) => {
      const next = prev.map((it, i) =>
        i === idx ? recalculateIngredient(it, safe) : it
      );
      applyTotals(next);
      return next;
    });
  };

  const updateItemGrams = (idx: number, delta: number) => {
    setItems((prev) => {
      const next = prev.map((it, i) =>
        i === idx
          ? recalculateIngredient(it, Math.max(5, it.quantityGrams + delta))
          : it
      );
      applyTotals(next);
      return next;
    });
  };

  const toggleItemRawCooked = (idx: number) => {
    setItems((prev) => {
      const next = prev.map((it, i) => {
        if (i !== idx || !canToggleRawCooked(it.cookingCategory)) return it;
        const isUncooked = it.state === 'raw' || it.state === 'dry';
        return convertFoodState(it, isUncooked ? 'cooked' : 'raw');
      });
      applyTotals(next);
      return next;
    });
  };

  const removeItem = (idx: number) => {
    setItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0) {
        applyTotals(next);
      }
      return next;
    });
  };

  const handlePickerSelect = (food: ExternalFoodResult) => {
    if (pickerState.mode === 'replace' && pickerState.targetIdx !== undefined) {
      const idx = pickerState.targetIdx;
      setItems((prev) => {
        const next = prev.map((it, i) => {
          if (i !== idx) return it;
          return recalculateIngredient(
            {
              ...it,
              name: food.name,
              per100g: food.per100g,
              nutritionSource: food.source,
              matchedReferenceKey: undefined,
              status: 'confirmed',
              confidence: 'high',
            },
            Math.max(1, it.quantityGrams)
          );
        });
        applyTotals(next);
        return next;
      });
    } else {
      const grams = 100;
      const macros = computeMacrosFromPer100g(food.per100g, grams);
      setItems((prev) => {
        const next: FoodItem[] = [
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
        ];
        applyTotals(next);
        return next;
      });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        ...meal,
        title: title.trim() || meal.title,
        dateKey,
        mealType,
        notes: notes.trim(),
        items,
        calories: Math.max(0, Math.round(calories)),
        protein: Math.max(0, Math.round(protein * 10) / 10),
        carbs: Math.max(0, Math.round(carbs * 10) / 10),
        fat: Math.max(0, Math.round(fat * 10) / 10),
        saturatedFat: Math.max(0, Math.round(saturatedFat * 10) / 10),
        fiber: Math.max(0, Math.round(fiber * 10) / 10),
        sugar: Math.max(0, Math.round(sugar * 10) / 10),
        sodiumMg: Math.max(0, Math.round(sodiumMg)),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="surface-card w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden animate-fade-up"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pt-3 px-5 pb-3 border-b border-black/[0.06] dark:border-white/[0.07] shrink-0">
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-[#8A8A94] dark:text-[#71717A]">
                  {confidenceLabel(meal.confidence, language)}
                </p>
                <h3 className="font-display text-lg font-semibold truncate">
                  {isEn ? 'Edit meal' : 'Editar comida'}
                </h3>
              </div>
              <button
                onClick={onClose}
                aria-label={isEn ? 'Close' : 'Cerrar'}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-[#EFEEEA] dark:hover:bg-[#222228]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            <div>
              <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Meal name' : 'Nombre de la comida'}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
                className="mt-1.5 w-full min-h-[48px] px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-[#111113]/20 dark:focus:ring-white/25"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                  {isEn ? 'Energy (est. kcal)' : 'Energía (kcal est.)'}
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={15000}
                  value={calories}
                  onChange={(e) => setCalories(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full min-h-[44px] px-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm font-semibold tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Category' : 'Momento del día'}
              </label>
              <div className="grid grid-cols-4 gap-1.5 mt-1.5 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
                {MEAL_TYPES.map((mt) => (
                  <button
                    key={mt}
                    type="button"
                    onClick={() => setMealType(mt)}
                    className={`min-h-[38px] rounded-xl text-xs font-medium transition-colors truncate px-1 ${
                      mealType === mt
                        ? 'bg-white dark:bg-[#17171B] text-[#111113] dark:text-white shadow-sm'
                        : 'text-[#5E5E66] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {mealTypeLabel(mt, language)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: isEn ? 'Protein' : 'Proteína', val: protein, set: setProtein, color: 'text-[#D95E50]' },
                  { label: isEn ? 'Carbs' : 'Carbs', val: carbs, set: setCarbs, color: 'text-[#D48A3B]' },
                  { label: isEn ? 'Fat' : 'Grasa', val: fat, set: setFat, color: 'text-[#4D7FBF]' },
                  { label: isEn ? 'Fiber' : 'Fibra', val: fiber, set: setFiber, color: 'text-[#4D8C6D]' },
                ].map((m) => (
                  <div key={m.label}>
                    <label className={`text-[11px] font-medium ${m.color}`}>{m.label} (g)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.1"
                      value={m.val}
                      onChange={(e) => m.set(Number(e.target.value) || 0)}
                      className="mt-1 w-full min-h-[42px] px-2 rounded-xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm font-semibold tabular-nums text-center focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              {energyCheck.note && (
                <p
                  className={`text-[11px] leading-relaxed ${
                    energyCheck.isCoherent ? 'text-[#4D8C6D]' : 'text-[#C46B2E]'
                  }`}
                >
                  {energyCheck.note}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn ? 'Ingredients (exact recalculation)' : 'Ingredientes (recálculo exacto)'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setPickerState({ open: true, mode: 'add', initialQuery: '' })
                  }
                  className="min-h-[36px] px-3 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" />
                  {isEn ? 'Add' : 'Añadir'}
                </button>
              </div>

              {items.length > 0 && (
                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                  {items.map((it, idx) => {
                    const canToggleState = canToggleRawCooked(it.cookingCategory);
                    const isUncooked = it.state === 'raw' || it.state === 'dry';
                    return (
                      <div key={it.id} className="py-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{it.name}</p>
                            <p className="text-[11px] text-[#8A8A94] tabular-nums">
                              {sourceLabel(it.nutritionSource, isEn)} · ~{Math.round(it.calories)} kcal · P {Math.round(it.protein)}g · C {Math.round(it.carbs)}g · G {Math.round(it.fat)}g
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            aria-label={isEn ? 'Remove item' : 'Quitar alimento'}
                            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#8A8A94] hover:text-[#D95E50] shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {canToggleState && (
                              <button
                                type="button"
                                onClick={() => toggleItemRawCooked(idx)}
                                className="min-h-[38px] px-2.5 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium"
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
                                  initialQuery: it.name,
                                })
                              }
                              className="min-h-[38px] px-2.5 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA] inline-flex items-center gap-1"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              {isEn ? 'Swap' : 'Cambiar'}
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateItemGrams(idx, -10)}
                              aria-label="Restar 10g"
                              className="min-w-[38px] min-h-[38px] rounded-full bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <div className="relative w-[76px]">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={5000}
                                value={Math.round(it.quantityGrams)}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (Number.isFinite(v) && v > 0) {
                                    setItemGramsExact(idx, v);
                                  }
                                }}
                                aria-label={isEn ? 'Grams' : 'Gramos'}
                                className="w-full min-h-[38px] px-2 pr-5 rounded-xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-xs font-semibold tabular-nums text-center focus:outline-none"
                              />
                              <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[#8A8A94]">
                                g
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => updateItemGrams(idx, 10)}
                              aria-label="Sumar 10g"
                              className="min-w-[38px] min-h-[38px] rounded-full bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center"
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
            </div>

            <div>
              <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Notes' : 'Notas'}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={600}
                className="mt-1.5 w-full p-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="px-5 py-4 pb-safe border-t border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#17171B] flex items-center gap-3 shrink-0">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label={isEn ? 'Delete meal' : 'Eliminar comida'}
                className="min-h-[48px] px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-[#D95E50] inline-flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await onDelete(meal.id);
                  onClose();
                }}
                className="min-h-[48px] px-4 rounded-2xl bg-[#D95E50] text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-transform"
              >
                {isEn ? 'Confirm delete' : 'Confirmar borrado'}
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="flex-1 min-h-[48px] rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              {saving
                ? isEn
                  ? 'Saving...'
                  : 'Guardando...'
                : isEn
                  ? 'Save changes'
                  : 'Guardar cambios'}
            </button>
          </div>
        </div>
      </div>

      <FoodPickerModal
        open={pickerState.open}
        language={language}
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
    </>
  );
};

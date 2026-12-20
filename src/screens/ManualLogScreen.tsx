import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Loader2,
  Plus,
  Search,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ExternalFoodResult, FoodItem, MealType } from '../models/types';
import { searchFoods } from '../services/api';
import { mealTypeLabel } from '../utils/i18n';
import { generateId, scalePer100g, sumMacros } from '../utils/nutrition';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const ManualLogScreen: React.FC = () => {
  const {
    profile,
    foods,
    selectedDate,
    saveMeal,
    saveCustomFood,
    deleteCustomFood,
    setSubView,
    setActiveTab,
    showToast,
  } = useApp();

  const isEn = profile.language === 'en';
  const [tab, setTab] = useState<'search' | 'custom' | 'saved'>('search');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [dateKey, setDateKey] = useState(selectedDate);

  // Open Food Facts search
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [results, setResults] = useState<ExternalFoodResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [pickedFood, setPickedFood] = useState<ExternalFoodResult | null>(null);
  const [pickedGrams, setPickedGrams] = useState(100);
  const abortRef = useRef<AbortController | null>(null);

  // Custom food / recipe creator
  const [customKind, setCustomKind] = useState<'food' | 'recipe'>('food');
  const [cName, setCName] = useState('');
  const [cBrand, setCBrand] = useState('');
  const [cGrams, setCGrams] = useState('100');
  const [cKcal, setCKcal] = useState('');
  const [cProt, setCProt] = useState('');
  const [cCarbs, setCCarbs] = useState('');
  const [cFat, setCFat] = useState('');
  const [cFiber, setCFiber] = useState('');
  const [recipeIngredients, setRecipeIngredients] = useState<FoodItem[]>([]);
  const [ingName, setIngName] = useState('');
  const [ingGrams, setIngGrams] = useState('100');
  const [ingKcal, setIngKcal] = useState('');
  const [ingProt, setIngProt] = useState('');
  const [ingCarbs, setIngCarbs] = useState('');
  const [ingFat, setIngFat] = useState('');
  const [ingFiber, setIngFiber] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSearching(true);
    setSearchErr(null);
    setHasSearched(true);
    setPickedFood(null);
    try {
      const resp = await searchFoods(q, profile.language, ctrl.signal);
      setResults(resp.results);
      if (resp.error) setSearchErr(resp.error);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setSearchErr(
          isEn
            ? 'Could not reach the food database.'
            : 'No se pudo conectar con la base de datos de alimentos.'
        );
      }
    } finally {
      setSearching(false);
    }
  };

  const handleLogPickedFood = async () => {
    if (!pickedFood) return;
    const grams = Math.max(1, Number(pickedGrams) || 100);
    const scaled = scalePer100g(pickedFood.per100g, grams);
    const sourceText =
      pickedFood.source === 'openfoodfacts' ? 'Open Food Facts' : pickedFood.source;
    const item: FoodItem = {
      id: generateId('it'),
      name: pickedFood.name,
      quantityGrams: grams,
      calories: scaled.calories,
      protein: scaled.protein,
      carbs: scaled.carbs,
      fat: scaled.fat,
      saturatedFat: scaled.saturatedFat,
      fiber: scaled.fiber,
      sugar: scaled.sugar,
      sodiumMg: scaled.sodiumMg,
      confidence: 'manual',
      status: 'confirmed',
      state: 'ready',
      nutritionSource: pickedFood.source,
      per100g: pickedFood.per100g,
    };
    setSaving(true);
    try {
      await saveMeal({
        title: pickedFood.name,
        dateKey,
        mealType,
        source: 'manual',
        confidence: 'manual',
        notes: pickedFood.brand && pickedFood.brand !== sourceText
          ? `${pickedFood.brand} · ${sourceText}`
          : sourceText,
        items: [item],
        ...scaled,
      });
      showToast(isEn ? 'Meal logged' : 'Comida registrada', 'success');
      setSubView(null);
      setActiveTab('diary');
    } finally {
      setSaving(false);
    }
  };

  const addRecipeIngredient = () => {
    const nm = ingName.trim();
    if (!nm) return;
    setRecipeIngredients((prev) => [
      ...prev,
      {
        id: generateId('ing'),
        name: nm,
        quantityGrams: Math.max(1, Number(ingGrams) || 100),
        calories: Math.max(0, Math.round(Number(ingKcal) || 0)),
        protein: Math.max(0, Number(ingProt) || 0),
        carbs: Math.max(0, Number(ingCarbs) || 0),
        fat: Math.max(0, Number(ingFat) || 0),
        fiber: Math.max(0, Number(ingFiber) || 0),
        confidence: 'manual',
      },
    ]);
    setIngName('');
    setIngKcal('');
    setIngProt('');
    setIngCarbs('');
    setIngFat('');
    setIngFiber('');
  };

  const recipeTotals = sumMacros(recipeIngredients);

  const handleSaveCustom = async (logImmediately: boolean) => {
    const cleanName = cName.trim();
    if (!cleanName) {
      showToast(isEn ? 'Enter a name first' : 'Introduce un nombre', 'error');
      return;
    }

    const macros =
      customKind === 'recipe' && recipeIngredients.length > 0
        ? recipeTotals
        : {
            calories: Math.max(0, Math.round(Number(cKcal) || 0)),
            protein: Math.max(0, Number(cProt) || 0),
            carbs: Math.max(0, Number(cCarbs) || 0),
            fat: Math.max(0, Number(cFat) || 0),
            fiber: Math.max(0, Number(cFiber) || 0),
            sugar: 0,
            sodiumMg: 0,
          };
    const servingGrams =
      customKind === 'recipe' && recipeIngredients.length > 0
        ? recipeIngredients.reduce((s, it) => s + it.quantityGrams, 0)
        : Math.max(1, Math.round(Number(cGrams) || 100));

    setSaving(true);
    try {
      await saveCustomFood({
        name: cleanName,
        brand: cBrand.trim(),
        kind: customKind,
        servingGrams,
        ingredients: customKind === 'recipe' ? recipeIngredients : [],
        ...macros,
      });

      if (logImmediately) {
        await saveMeal({
          title: cleanName,
          dateKey,
          mealType,
          source: customKind === 'recipe' ? 'recipe' : 'manual',
          confidence: 'manual',
          notes: cBrand.trim(),
          items:
            customKind === 'recipe' && recipeIngredients.length > 0
              ? recipeIngredients
              : [
                  {
                    id: generateId('it'),
                    name: cleanName,
                    quantityGrams: servingGrams,
                    calories: macros.calories,
                    protein: macros.protein,
                    carbs: macros.carbs,
                    fat: macros.fat,
                    fiber: macros.fiber,
                    confidence: 'manual',
                  },
                ],
          ...macros,
        });
        showToast(isEn ? 'Saved & logged' : 'Guardado y registrado', 'success');
        setSubView(null);
        setActiveTab('diary');
      } else {
        showToast(isEn ? 'Saved to your library' : 'Guardado en tus alimentos', 'success');
        setTab('saved');
        setCName('');
        setCBrand('');
        setCKcal('');
        setCProt('');
        setCCarbs('');
        setCFat('');
        setCFiber('');
        setRecipeIngredients([]);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-28 lg:pb-10">
      <header className="flex items-center gap-3">
        <button
          onClick={() => setSubView(null)}
          aria-label={isEn ? 'Back' : 'Volver'}
          className="w-10 h-10 rounded-full surface-card flex items-center justify-center shrink-0 active:scale-95"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold leading-tight">
            {isEn ? 'Manual Log' : 'Registro manual'}
          </h1>
          <p className="text-xs text-[#8A8A94] dark:text-[#71717A]">
            {isEn
              ? 'BEDCA, USDA & Open Food Facts search, custom foods & recipes'
              : 'BEDCA, USDA y Open Food Facts, alimentos propios y recetas'}
          </p>
        </div>
      </header>

      {/* Date & Meal Type selector */}
      <section className="surface-card rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
            {isEn ? 'Date' : 'Fecha'}
          </label>
          <input
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="mt-1 w-full h-11 px-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm tabular-nums focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
            {isEn ? 'Meal category' : 'Momento del día'}
          </label>
          <div className="grid grid-cols-4 gap-1 mt-1 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
            {MEAL_TYPES.map((mt) => (
              <button
                key={mt}
                type="button"
                onClick={() => setMealType(mt)}
                className={`min-h-[34px] rounded-xl text-[11px] font-medium truncate px-1 transition-colors ${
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
      </section>

      {/* Mode Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
        {[
          { id: 'search' as const, label: isEn ? 'Search' : 'Buscar' },
          { id: 'custom' as const, label: isEn ? 'Create' : 'Crear / Receta' },
          { id: 'saved' as const, label: isEn ? `Saved (${foods.length})` : `Guardados (${foods.length})` },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap px-2 ${
              tab === item.id
                ? 'bg-white dark:bg-[#17171B] text-[#111113] dark:text-white shadow-sm'
                : 'text-[#5E5E66] dark:text-[#A1A1AA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* SEARCH TAB */}
      {tab === 'search' && (
        <div className="space-y-4">
          <form onSubmit={runSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8A8A94] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isEn ? 'Search food (e.g. Greek yogurt, oats)...' : 'Buscar alimento (ej. yogur griego, avena)...'}
                className="w-full h-12 pl-10 pr-4 rounded-2xl surface-card text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#111113]/20 dark:focus:ring-white/25"
              />
            </div>
            <button
              type="submit"
              disabled={searching || query.trim().length < 2}
              className="h-12 px-5 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold disabled:opacity-40 shrink-0"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : isEn ? 'Find' : 'Buscar'}
            </button>
          </form>

          {searchErr && (
            <div className="surface-card rounded-2xl p-4 text-xs text-[#D95E50]">
              {searchErr}
            </div>
          )}

          {pickedFood && (
            <div className="surface-card rounded-3xl p-5 space-y-4 animate-fade-up">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold">{pickedFood.name}</h3>
                  <p className="text-xs text-[#8A8A94]">
                    {pickedFood.source === 'openfoodfacts' ? 'Open Food Facts' : pickedFood.source}
                    {pickedFood.brand && pickedFood.brand !== pickedFood.source
                      ? ` · ${pickedFood.brand}`
                      : ''}{' '}
                    · {isEn ? 'Values per 100g' : 'Valores por 100 g'}
                  </p>
                </div>
                <button
                  onClick={() => setPickedFood(null)}
                  className="text-xs text-[#8A8A94] hover:text-[#111113] dark:hover:text-white"
                >
                  {isEn ? 'Change' : 'Cambiar'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                    {isEn ? 'Quantity (grams)' : 'Cantidad (gramos)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={pickedGrams}
                    onChange={(e) => setPickedGrams(Math.max(1, Number(e.target.value) || 0))}
                    className="mt-1 w-full h-12 px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base font-semibold tabular-nums focus:outline-none"
                  />
                </div>
                <div className="h-12 px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[#8A8A94]">{isEn ? 'Est. total' : 'Total est.'}</span>
                  <span className="font-bold text-sm">
                    {scalePer100g(pickedFood.per100g, pickedGrams).calories} kcal
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleLogPickedFood()}
                className="w-full h-12 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold active:scale-[0.98] transition-transform"
              >
                {isEn ? 'Add to diary' : 'Añadir al diario'}
              </button>
            </div>
          )}

          {!pickedFood && results.length > 0 && (
            <div className="space-y-2">
              {results.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setPickedFood(item);
                    setPickedGrams(100);
                  }}
                  className="surface-card w-full rounded-2xl p-3.5 text-left flex items-center gap-3 active:scale-[0.99] transition-transform"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] overflow-hidden flex items-center justify-center shrink-0">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <UtensilsCrossed className="w-4 h-4 text-[#8A8A94]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <p className="text-xs text-[#8A8A94] truncate">
                      {item.source === 'openfoodfacts' ? 'Open Food Facts' : item.source}
                      {item.brand && item.brand !== item.source ? ` · ${item.brand}` : ''}
                      {' · '}
                      {item.per100g.calories} kcal / 100g
                    </p>
                  </div>
                  <Plus className="w-4 h-4 text-[#8A8A94] shrink-0" />
                </button>
              ))}
            </div>
          )}

          {hasSearched && !searching && !searchErr && results.length === 0 && (
            <div className="surface-card rounded-3xl p-6 text-center space-y-2">
              <p className="font-display text-sm font-semibold">
                {isEn ? 'No matches found' : 'Sin coincidencias'}
              </p>
              <p className="text-xs text-[#8A8A94]">
                {isEn
                  ? 'We never invent results. Try another keyword or create a custom food.'
                  : 'No inventamos resultados. Prueba otro término o crea un alimento personalizado.'}
              </p>
              <button
                onClick={() => {
                  setCName(query.trim());
                  setTab('custom');
                }}
                className="mt-2 min-h-[40px] px-4 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-semibold"
              >
                {isEn ? 'Create custom food' : 'Crear alimento personalizado'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* CUSTOM FOOD / RECIPE TAB */}
      {tab === 'custom' && (
        <div className="surface-card rounded-3xl p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
            <button
              type="button"
              onClick={() => setCustomKind('food')}
              className={`min-h-[38px] rounded-xl text-xs font-semibold ${
                customKind === 'food'
                  ? 'bg-white dark:bg-[#17171B] shadow-sm'
                  : 'text-[#5E5E66] dark:text-[#A1A1AA]'
              }`}
            >
              {isEn ? 'Custom food' : 'Alimento personalizado'}
            </button>
            <button
              type="button"
              onClick={() => setCustomKind('recipe')}
              className={`min-h-[38px] rounded-xl text-xs font-semibold ${
                customKind === 'recipe'
                  ? 'bg-white dark:bg-[#17171B] shadow-sm'
                  : 'text-[#5E5E66] dark:text-[#A1A1AA]'
              }`}
            >
              {isEn ? 'Recipe' : 'Receta con ingredientes'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Name' : 'Nombre'}
              </label>
              <input
                type="text"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                maxLength={120}
                placeholder={customKind === 'recipe' ? (isEn ? 'e.g. Oatmeal bowl' : 'Ej. Porridge de avena') : (isEn ? 'e.g. Whole wheat toast' : 'Ej. Tostada integral')}
                className="mt-1 w-full h-11 px-3.5 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Brand or note (optional)' : 'Marca o nota (opcional)'}
              </label>
              <input
                type="text"
                value={cBrand}
                onChange={(e) => setCBrand(e.target.value)}
                maxLength={80}
                className="mt-1 w-full h-11 px-3.5 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm focus:outline-none"
              />
            </div>
          </div>

          {customKind === 'food' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: isEn ? 'Portion (g)' : 'Ración (g)', val: cGrams, set: setCGrams },
                { label: isEn ? 'Energy (kcal)' : 'Energía (kcal)', val: cKcal, set: setCKcal },
                { label: isEn ? 'Protein (g)' : 'Proteína (g)', val: cProt, set: setCProt },
                { label: isEn ? 'Carbs (g)' : 'Carbs (g)', val: cCarbs, set: setCCarbs },
                { label: isEn ? 'Fat (g)' : 'Grasa (g)', val: cFat, set: setCFat },
                { label: isEn ? 'Fiber (g)' : 'Fibra (g)', val: cFiber, set: setCFiber },
              ].map((f) => (
                <div key={f.label}>
                  <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">{f.label}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    placeholder="0"
                    className="mt-1 w-full h-11 px-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm tabular-nums focus:outline-none"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Recipe ingredients' : 'Ingredientes de la receta'}
              </p>
              {recipeIngredients.length > 0 && (
                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                  {recipeIngredients.map((it) => (
                    <div key={it.id} className="py-2 flex items-center justify-between text-xs gap-2">
                      <span className="truncate font-medium">
                        {it.name} ({it.quantityGrams}g)
                      </span>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span>{it.calories} kcal</span>
                        <button
                          type="button"
                          onClick={() =>
                            setRecipeIngredients((prev) => prev.filter((x) => x.id !== it.id))
                          }
                          className="text-[#8A8A94] hover:text-[#D95E50]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 text-xs font-semibold tabular-nums flex justify-between">
                    <span>{isEn ? 'Total recipe' : 'Total receta'}</span>
                    <span>
                      {recipeTotals.calories} kcal · P {recipeTotals.protein}g · C {recipeTotals.carbs}g · G {recipeTotals.fat}g
                    </span>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={ingName}
                    onChange={(e) => setIngName(e.target.value)}
                    placeholder={isEn ? 'Ingredient' : 'Ingrediente'}
                    className="col-span-2 h-10 px-3 rounded-xl bg-white dark:bg-[#17171B] text-base sm:text-xs focus:outline-none"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    value={ingGrams}
                    onChange={(e) => setIngGrams(e.target.value)}
                    placeholder="g"
                    className="h-10 px-2.5 rounded-xl bg-white dark:bg-[#17171B] text-base sm:text-xs tabular-nums focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  <input type="number" inputMode="decimal" value={ingKcal} onChange={(e) => setIngKcal(e.target.value)} placeholder="kcal" className="h-10 px-1.5 rounded-lg bg-white dark:bg-[#17171B] text-base sm:text-[11px] tabular-nums focus:outline-none" />
                  <input type="number" inputMode="decimal" value={ingProt} onChange={(e) => setIngProt(e.target.value)} placeholder="P" className="h-10 px-1.5 rounded-lg bg-white dark:bg-[#17171B] text-base sm:text-[11px] tabular-nums focus:outline-none" />
                  <input type="number" inputMode="decimal" value={ingCarbs} onChange={(e) => setIngCarbs(e.target.value)} placeholder="C" className="h-10 px-1.5 rounded-lg bg-white dark:bg-[#17171B] text-base sm:text-[11px] tabular-nums focus:outline-none" />
                  <input type="number" inputMode="decimal" value={ingFat} onChange={(e) => setIngFat(e.target.value)} placeholder="G" className="h-10 px-1.5 rounded-lg bg-white dark:bg-[#17171B] text-base sm:text-[11px] tabular-nums focus:outline-none" />
                  <input type="number" inputMode="decimal" value={ingFiber} onChange={(e) => setIngFiber(e.target.value)} placeholder="F" className="h-10 px-1.5 rounded-lg bg-white dark:bg-[#17171B] text-base sm:text-[11px] tabular-nums focus:outline-none" />
                </div>
                <button
                  type="button"
                  onClick={addRecipeIngredient}
                  className="w-full h-9 rounded-xl bg-[#EFEEEA] dark:bg-[#2C2C34] text-xs font-semibold"
                >
                  + {isEn ? 'Add ingredient' : 'Añadir ingrediente'}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveCustom(false)}
              className="flex-1 h-12 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-semibold"
            >
              {isEn ? 'Save to library' : 'Solo guardar'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveCustom(true)}
              className="flex-1 h-12 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold"
            >
              {isEn ? 'Save & log now' : 'Guardar y registrar'}
            </button>
          </div>
        </div>
      )}

      {/* SAVED FOODS & RECIPES TAB */}
      {tab === 'saved' && (
        <div className="space-y-2.5">
          {foods.length === 0 ? (
            <div className="surface-card rounded-3xl p-8 text-center space-y-2">
              <BookMarked className="w-6 h-6 mx-auto text-[#8A8A94]" />
              <p className="font-display text-sm font-semibold">
                {isEn ? 'No saved foods or recipes yet' : 'Aún no tienes alimentos o recetas guardadas'}
              </p>
            </div>
          ) : (
            foods.map((food) => (
              <div
                key={food.id}
                className="surface-card rounded-2xl p-4 flex items-center gap-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{food.name}</p>
                  <p className="text-xs text-[#8A8A94] tabular-nums">
                    {food.kind === 'recipe' ? (isEn ? 'Recipe' : 'Receta') : `${food.servingGrams} g`} · {food.calories} kcal · P {food.protein}g · C {food.carbs}g · G {food.fat}g
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await saveMeal({
                      title: food.name,
                      dateKey,
                      mealType,
                      source: food.kind === 'recipe' ? 'recipe' : 'manual',
                      confidence: 'manual',
                      notes: food.brand,
                      items:
                        food.ingredients.length > 0
                          ? food.ingredients
                          : [
                              {
                                id: generateId('it'),
                                name: food.name,
                                quantityGrams: food.servingGrams,
                                calories: food.calories,
                                protein: food.protein,
                                carbs: food.carbs,
                                fat: food.fat,
                                fiber: food.fiber,
                                confidence: 'manual',
                              },
                            ],
                      calories: food.calories,
                      protein: food.protein,
                      carbs: food.carbs,
                      fat: food.fat,
                      fiber: food.fiber,
                      sugar: food.sugar,
                      sodiumMg: food.sodiumMg,
                    });
                    showToast(isEn ? 'Added to diary' : 'Añadido al diario', 'success');
                    setSubView(null);
                    setActiveTab('diary');
                  }}
                  className="h-9 px-3 rounded-xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold shrink-0"
                >
                  {isEn ? 'Log' : 'Añadir'}
                </button>
                <button
                  onClick={() => void deleteCustomFood(food.id)}
                  aria-label={isEn ? 'Delete saved item' : 'Eliminar guardado'}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8A8A94] hover:text-[#D95E50] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

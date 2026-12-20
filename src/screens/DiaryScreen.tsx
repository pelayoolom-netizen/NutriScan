import React, { useMemo, useState } from 'react';
import { CalendarDays, Camera, Plus, UtensilsCrossed } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DateStrip } from '../components/DateStrip';
import { MealCard } from '../components/MealCard';
import type { MealType } from '../models/types';
import { formatLongDate } from '../utils/date';
import { mealTypeLabel } from '../utils/i18n';
import { sumMacros } from '../utils/nutrition';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const DiaryScreen: React.FC = () => {
  const {
    profile,
    meals,
    selectedDate,
    setSelectedDate,
    setSubView,
    setActiveTab,
    setEditingMeal,
  } = useApp();

  const isEn = profile.language === 'en';
  const [viewMode, setViewMode] = useState<'day' | 'history'>('day');
  const [filterType, setFilterType] = useState<MealType | 'all'>('all');

  const mealsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of meals) {
      map[m.dateKey] = (map[m.dateKey] ?? 0) + 1;
    }
    return map;
  }, [meals]);

  const dayMeals = useMemo(
    () =>
      meals
        .filter((m) => m.dateKey === selectedDate)
        .filter((m) => filterType === 'all' || m.mealType === filterType)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [meals, selectedDate, filterType]
  );

  const dayTotals = useMemo(
    () => sumMacros(meals.filter((m) => m.dateKey === selectedDate)),
    [meals, selectedDate]
  );

  const historyGroups = useMemo(() => {
    const filtered = meals.filter((m) => filterType === 'all' || m.mealType === filterType);
    const groups = new Map<string, typeof meals>();
    for (const m of filtered) {
      const list = groups.get(m.dateKey) ?? [];
      list.push(m);
      groups.set(m.dateKey, list);
    }
    return Array.from(groups.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [meals, filterType]);

  return (
    <div className="space-y-5 pb-28 lg:pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {isEn ? 'Food Diary' : 'Diario de alimentación'}
          </h1>
          <p className="text-xs sm:text-sm text-[#8A8A94] dark:text-[#71717A] capitalize">
            {viewMode === 'day'
              ? formatLongDate(selectedDate, profile.language)
              : isEn
                ? `${meals.length} total records`
                : `${meals.length} registros en total`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubView('manual-log')}
            className="min-h-[42px] px-4 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" />
            {isEn ? 'Log food' : 'Registrar'}
          </button>
        </div>
      </header>

      {/* Day / Full History Segmented Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
          <button
            onClick={() => setViewMode('day')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold transition-colors ${
              viewMode === 'day'
                ? 'bg-white dark:bg-[#17171B] text-[#111113] dark:text-white shadow-sm'
                : 'text-[#5E5E66] dark:text-[#A1A1AA]'
            }`}
          >
            {isEn ? 'By day' : 'Por día'}
          </button>
          <button
            onClick={() => setViewMode('history')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold transition-colors ${
              viewMode === 'history'
                ? 'bg-white dark:bg-[#17171B] text-[#111113] dark:text-white shadow-sm'
                : 'text-[#5E5E66] dark:text-[#A1A1AA]'
            }`}
          >
            {isEn ? 'Full history' : 'Historial completo'}
          </button>
        </div>

        {viewMode === 'day' && (
          <label className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl surface-card text-xs font-medium cursor-pointer">
            <CalendarDays className="w-4 h-4 text-[#5E5E66] dark:text-[#A1A1AA] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-base sm:text-xs focus:outline-none tabular-nums"
            />
          </label>
        )}
      </div>

      {viewMode === 'day' && (
        <>
          <DateStrip
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            language={profile.language}
            mealsByDate={mealsByDate}
          />

          <section className="surface-card rounded-3xl p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div>
              <p className="text-[11px] text-[#8A8A94]">{isEn ? 'Energy' : 'Energía'}</p>
              <p className="font-display text-lg font-bold tabular-nums">
                ~{Math.round(dayTotals.calories)} <span className="text-xs font-normal">kcal</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#D95E50]">{isEn ? 'Protein' : 'Proteína'}</p>
              <p className="font-display text-lg font-bold tabular-nums">{Math.round(dayTotals.protein)} g</p>
            </div>
            <div>
              <p className="text-[11px] text-[#D48A3B]">{isEn ? 'Carbs' : 'Carbs'}</p>
              <p className="font-display text-lg font-bold tabular-nums">{Math.round(dayTotals.carbs)} g</p>
            </div>
            <div>
              <p className="text-[11px] text-[#4D7FBF]">{isEn ? 'Fat' : 'Grasa'}</p>
              <p className="font-display text-lg font-bold tabular-nums">{Math.round(dayTotals.fat)} g</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] text-[#4D8C6D]">{isEn ? 'Fiber' : 'Fibra'}</p>
              <p className="font-display text-lg font-bold tabular-nums">{Math.round(dayTotals.fiber)} g</p>
            </div>
          </section>
        </>
      )}

      {/* Meal Type Filter */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          onClick={() => setFilterType('all')}
          className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            filterType === 'all'
              ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
              : 'bg-[#EFEEEA] dark:bg-[#222228] text-[#5E5E66] dark:text-[#A1A1AA]'
          }`}
        >
          {isEn ? 'All' : 'Todas'}
        </button>
        {MEAL_TYPES.map((mt) => (
          <button
            key={mt}
            onClick={() => setFilterType(mt)}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              filterType === mt
                ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
                : 'bg-[#EFEEEA] dark:bg-[#222228] text-[#5E5E66] dark:text-[#A1A1AA]'
            }`}
          >
            {mealTypeLabel(mt, profile.language)}
          </button>
        ))}
      </div>

      {/* Meal List */}
      {viewMode === 'day' ? (
        dayMeals.length === 0 ? (
          <div className="surface-card rounded-3xl p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] mx-auto flex items-center justify-center text-[#8A8A94]">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <p className="font-display text-base font-semibold">
              {isEn ? 'No meals recorded for this day' : 'Sin comidas registradas este día'}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                onClick={() => setActiveTab('scan')}
                className="min-h-[42px] px-4 rounded-xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                {isEn ? 'Scan meal' : 'Escanear'}
              </button>
              <button
                onClick={() => setSubView('manual-log')}
                className="min-h-[42px] px-4 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium"
              >
                {isEn ? 'Add manually' : 'Añadir manual'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {dayMeals.map((m) => (
              <MealCard
                key={m.id}
                meal={m}
                language={profile.language}
                onClick={() => setEditingMeal(m)}
              />
            ))}
          </div>
        )
      ) : historyGroups.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 text-center space-y-2">
          <p className="font-display text-base font-semibold">
            {isEn ? 'Your history is empty' : 'Tu historial está vacío'}
          </p>
          <p className="text-xs text-[#8A8A94]">
            {isEn
              ? 'Recorded meals will appear here grouped by date.'
              : 'Aquí aparecerán tus comidas agrupadas por fecha.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {historyGroups.map(([dk, groupMeals]) => {
            const totals = sumMacros(groupMeals);
            return (
              <div key={dk} className="space-y-2.5">
                <div className="flex items-baseline justify-between px-1">
                  <h3 className="font-display text-sm font-semibold capitalize">
                    {formatLongDate(dk, profile.language)}
                  </h3>
                  <span className="text-xs text-[#8A8A94] tabular-nums">
                    ~{Math.round(totals.calories)} kcal
                  </span>
                </div>
                {groupMeals.map((m) => (
                  <MealCard
                    key={m.id}
                    meal={m}
                    language={profile.language}
                    onClick={() => setEditingMeal(m)}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

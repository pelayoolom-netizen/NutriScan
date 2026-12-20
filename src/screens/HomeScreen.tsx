import React, { useMemo } from 'react';
import {
  Camera,
  ChevronRight,
  Droplets,
  MessageCircle,
  Plus,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DateStrip } from '../components/DateStrip';
import { MacroRing } from '../components/MacroRing';
import { MealCard } from '../components/MealCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { formatLongDate, getGreetingKey, isToday } from '../utils/date';
import { mealTypeLabel, t } from '../utils/i18n';
import { formatVolume, sumMacros } from '../utils/nutrition';
import type { MealType } from '../models/types';

export const HomeScreen: React.FC = () => {
  const {
    profile,
    meals,
    hydration,
    selectedDate,
    setSelectedDate,
    setActiveTab,
    setSubView,
    setEditingMeal,
    addHydration,
    showToast,
  } = useApp();

  const lang = profile.language;
  const copy = t(lang);
  const greetingKey = getGreetingKey();

  const dayMeals = useMemo(
    () => meals.filter((m) => m.dateKey === selectedDate).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [meals, selectedDate]
  );

  const dayTotals = useMemo(() => sumMacros(dayMeals), [dayMeals]);

  const dayWaterMl = useMemo(
    () =>
      hydration
        .filter((h) => h.dateKey === selectedDate)
        .reduce((acc, h) => acc + h.amountMl, 0),
    [hydration, selectedDate]
  );

  const mealsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of meals) {
      map[m.dateKey] = (map[m.dateKey] ?? 0) + 1;
    }
    return map;
  }, [meals]);

  const mealTypeSummary = useMemo(() => {
    const types: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
    return types.map((type) => {
      const subset = dayMeals.filter((m) => m.mealType === type);
      return {
        type,
        count: subset.length,
        calories: subset.reduce((s, m) => s + m.calories, 0),
      };
    });
  }, [dayMeals]);

  const waterProgress =
    profile.waterReferenceMl > 0
      ? Math.min(1, dayWaterMl / profile.waterReferenceMl)
      : 0;

  const macroCards = [
    {
      label: copy.home.protein,
      grams: dayTotals.protein,
      color: '#D95E50',
      share:
        dayTotals.protein * 4 + dayTotals.carbs * 4 + dayTotals.fat * 9 > 0
          ? (dayTotals.protein * 4) / (dayTotals.protein * 4 + dayTotals.carbs * 4 + dayTotals.fat * 9)
          : 0,
    },
    {
      label: copy.home.carbs,
      grams: dayTotals.carbs,
      color: '#D48A3B',
      share:
        dayTotals.protein * 4 + dayTotals.carbs * 4 + dayTotals.fat * 9 > 0
          ? (dayTotals.carbs * 4) / (dayTotals.protein * 4 + dayTotals.carbs * 4 + dayTotals.fat * 9)
          : 0,
    },
    {
      label: copy.home.fat,
      grams: dayTotals.fat,
      color: '#4D7FBF',
      share:
        dayTotals.protein * 4 + dayTotals.carbs * 4 + dayTotals.fat * 9 > 0
          ? (dayTotals.fat * 9) / (dayTotals.protein * 4 + dayTotals.carbs * 4 + dayTotals.fat * 9)
          : 0,
    },
    {
      label: copy.home.fiber,
      grams: dayTotals.fiber,
      color: '#4D8C6D',
      share: dayTotals.fiber > 0 ? Math.min(1, dayTotals.fiber / 30) : 0,
    },
  ];

  const handleQuickGlass = async () => {
    await addHydration(250, lang === 'en' ? 'Glass of water' : 'Vaso de agua', selectedDate);
    showToast(lang === 'en' ? '+250 ml logged' : '+250 ml añadidos', 'success');
  };

  return (
    <div className="space-y-6 pb-28 lg:pb-10">
      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 lg:hidden mb-1">
            <img
              src="/pwa-192x192.png"
              alt="NUTRISCAN"
              className="w-6 h-6 rounded-md object-cover"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-sm font-bold tracking-tight">NUTRISCAN</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold leading-tight truncate">
            {copy.greetings[greetingKey]}
            {profile.displayName ? `, ${profile.displayName}` : ''}
          </h1>
          <p className="text-xs sm:text-sm text-[#8A8A94] dark:text-[#71717A] capitalize mt-0.5">
            {isToday(selectedDate) ? `${copy.home.today} · ` : ''}
            {formatLongDate(selectedDate, lang)}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton language={lang} variant="compact" />
          </div>
          <button
            onClick={() => setSubView('assistant')}
            aria-label={copy.home.assistant}
            className="min-w-[42px] min-h-[42px] px-3 rounded-2xl surface-card flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-95 transition-transform"
          >
            <MessageCircle className="w-4 h-4" strokeWidth={1.8} />
            <span className="hidden sm:inline whitespace-nowrap">{copy.home.assistant}</span>
          </button>
        </div>
      </header>

      {/* 7-day strip */}
      <DateStrip
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        language={lang}
        mealsByDate={mealsByDate}
      />

      {/* Main 2-column responsive layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column: Energy summary + Macros + Quick Actions */}
        <div className="lg:col-span-7 space-y-4">
          {/* Dominant Hero Energy Card */}
          <section className="surface-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-medium text-[#8A8A94] dark:text-[#71717A]">
                  {copy.home.estimatedEnergy}
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-4xl sm:text-5xl font-bold tabular-nums leading-none">
                    {Math.round(dayTotals.calories)}
                  </span>
                  <span className="text-sm font-medium text-[#8A8A94] dark:text-[#71717A]">
                    {copy.home.kcalUnit}
                  </span>
                </div>
                <p className="text-xs text-[#8A8A94] dark:text-[#71717A] max-w-xs pt-1">
                  {copy.home.approximateNote}
                </p>
              </div>

              <MacroRing
                size={112}
                strokeWidth={10}
                segments={[
                  { value: dayTotals.protein * 4, color: '#D95E50' },
                  { value: dayTotals.carbs * 4, color: '#D48A3B' },
                  { value: dayTotals.fat * 9, color: '#4D7FBF' },
                ]}
              >
                <span className="font-display text-base font-bold tabular-nums">
                  {dayMeals.length}
                </span>
                <span className="text-[10px] text-[#8A8A94] dark:text-[#71717A] leading-tight">
                  {lang === 'en'
                    ? dayMeals.length === 1
                      ? 'meal'
                      : 'meals'
                    : dayMeals.length === 1
                      ? 'comida'
                      : 'comidas'}
                </span>
              </MacroRing>
            </div>
          </section>

          {/* 4-Card Macro Grid */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {macroCards.map((m) => (
              <div
                key={m.label}
                className="surface-card rounded-2xl p-4 flex flex-col items-start gap-3"
              >
                <div className="w-full flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA] truncate">
                    {m.label}
                  </span>
                  <MacroRing size={32} strokeWidth={3.5} progress={m.share} color={m.color} />
                </div>
                <p className="font-display text-xl font-bold tabular-nums leading-none">
                  {Math.round(m.grams)}
                  <span className="text-xs font-medium text-[#8A8A94] ml-0.5">g</span>
                </p>
              </div>
            ))}
          </section>

          {/* Quick Actions */}
          <section className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setActiveTab('scan')}
              className="h-14 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
            >
              <Camera className="w-[18px] h-[18px]" strokeWidth={2} />
              <span className="whitespace-nowrap">{copy.home.scanMeal}</span>
            </button>
            <button
              onClick={() => setSubView('manual-log')}
              className="surface-card h-14 rounded-2xl px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Plus className="w-[18px] h-[18px]" strokeWidth={2} />
              <span className="whitespace-nowrap">{copy.home.addManual}</span>
            </button>
          </section>

          {/* Meal Categories Summary */}
          <section className="surface-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[15px] font-semibold">{copy.home.mealsToday}</h2>
              <button
                onClick={() => setActiveTab('diary')}
                className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA] inline-flex items-center gap-0.5 hover:text-[#111113] dark:hover:text-white"
              >
                {copy.nav.diary}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {mealTypeSummary.map((s) => (
                <button
                  key={s.type}
                  onClick={() => setActiveTab('diary')}
                  className="text-left p-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] hover:bg-[#EFEEEA] dark:hover:bg-[#2A2A32] transition-colors"
                >
                  <p className="text-xs text-[#8A8A94] dark:text-[#71717A] truncate">
                    {mealTypeLabel(s.type, lang)}
                  </p>
                  <p className="font-display text-[15px] font-semibold tabular-nums mt-1">
                    {s.count > 0 ? `~${Math.round(s.calories)}` : '—'}
                  </p>
                  <p className="text-[11px] text-[#8A8A94] mt-0.5 truncate">
                    {s.count > 0
                      ? `${s.count} ${lang === 'en' ? (s.count === 1 ? 'entry' : 'entries') : s.count === 1 ? 'registro' : 'registros'}`
                      : copy.home.noMealYet}
                  </p>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: Hydration + Recent Meals */}
        <div className="lg:col-span-5 space-y-4">
          {/* Hydration Card */}
          <section className="surface-card rounded-3xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#2D87C8]/12 text-[#2D87C8] flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5" strokeWidth={1.9} />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#8A8A94] dark:text-[#71717A]">
                    {copy.home.water}
                  </p>
                  <p className="font-display text-xl font-bold tabular-nums leading-tight">
                    {formatVolume(dayWaterMl, profile.unitSystem)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => void handleQuickGlass()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#2D87C8] text-white text-xs font-semibold whitespace-nowrap active:scale-95 transition-transform"
              >
                {copy.home.addGlass}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-[#EFEEEA] dark:bg-[#222228] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2D87C8] transition-all duration-300"
                  style={{ width: `${Math.round(waterProgress * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#8A8A94] dark:text-[#71717A]">
                <span className="tabular-nums">
                  {copy.home.hydrationRef}: {formatVolume(profile.waterReferenceMl, profile.unitSystem)}
                </span>
                <button
                  onClick={() => setSubView('hydration')}
                  className="font-medium text-[#2D87C8] hover:underline whitespace-nowrap"
                >
                  {copy.home.openHydration}
                </button>
              </div>
            </div>
          </section>

          {/* Recent Meals */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-[15px] font-semibold">
                {copy.home.recentMeals}
              </h2>
              {dayMeals.length > 0 && (
                <button
                  onClick={() => setActiveTab('diary')}
                  className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-white"
                >
                  {lang === 'en' ? 'See all' : 'Ver todo'}
                </button>
              )}
            </div>

            {dayMeals.length === 0 ? (
              <div className="surface-card rounded-3xl p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center mx-auto text-[#8A8A94]">
                  <UtensilsCrossed className="w-5 h-5" strokeWidth={1.7} />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-[15px] font-semibold">
                    {copy.home.emptyTitle}
                  </h3>
                  <p className="text-xs text-[#8A8A94] dark:text-[#71717A] leading-relaxed max-w-xs mx-auto">
                    {copy.home.emptyBody}
                  </p>
                </div>
                <div className="pt-1 flex items-center justify-center gap-2">
                  <button
                    onClick={() => setActiveTab('scan')}
                    className="min-h-[40px] px-4 rounded-xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold active:scale-95 transition-transform"
                  >
                    {copy.home.scanMeal}
                  </button>
                  <button
                    onClick={() => setSubView('manual-log')}
                    className="min-h-[40px] px-4 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium active:scale-95 transition-transform"
                  >
                    {copy.home.addManual}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {dayMeals.slice(0, 5).map((meal) => (
                  <MealCard
                    key={meal.id}
                    meal={meal}
                    language={lang}
                    onClick={() => setEditingMeal(meal)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Mobile PWA install button */}
          <div className="sm:hidden">
            <PWAInstallButton language={lang} />
          </div>
        </div>
      </div>
    </div>
  );
};

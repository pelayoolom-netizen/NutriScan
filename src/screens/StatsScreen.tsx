import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatWeekdayDay, getRecentDateKeys, shiftDateKey, toDateKey } from '../utils/date';
import { sumMacros } from '../utils/nutrition';

export const StatsScreen: React.FC = () => {
  const { profile, meals, hydration, setActiveTab } = useApp();
  const isEn = profile.language === 'en';
  const [rangeDays, setRangeDays] = useState<7 | 14>(7);

  const series = useMemo(() => {
    const keys = getRecentDateKeys(toDateKey(), rangeDays);
    return keys.map((dk) => {
      const dm = meals.filter((m) => m.dateKey === dk);
      const macros = sumMacros(dm);
      const waterMl = hydration
        .filter((h) => h.dateKey === dk)
        .reduce((s, h) => s + h.amountMl, 0);
      return {
        dateKey: dk,
        label: formatWeekdayDay(dk, profile.language),
        calories: Math.round(macros.calories),
        protein: Math.round(macros.protein),
        carbs: Math.round(macros.carbs),
        fat: Math.round(macros.fat),
        fiber: Math.round(macros.fiber),
        waterMl,
        mealCount: dm.length,
      };
    });
  }, [meals, hydration, rangeDays, profile.language]);

  const activeDays = series.filter((d) => d.mealCount > 0);
  const hasAnyData = meals.length > 0 || hydration.length > 0;

  const averages = useMemo(() => {
    if (activeDays.length === 0) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    }
    const n = activeDays.length;
    return {
      calories: Math.round(activeDays.reduce((s, d) => s + d.calories, 0) / n),
      protein: Math.round(activeDays.reduce((s, d) => s + d.protein, 0) / n),
      carbs: Math.round(activeDays.reduce((s, d) => s + d.carbs, 0) / n),
      fat: Math.round(activeDays.reduce((s, d) => s + d.fat, 0) / n),
      fiber: Math.round(activeDays.reduce((s, d) => s + d.fiber, 0) / n),
    };
  }, [activeDays]);

  const comparison = useMemo(() => {
    const todayKey = toDateKey();
    const yesterdayKey = shiftDateKey(todayKey, -1);
    const todayMacros = sumMacros(meals.filter((m) => m.dateKey === todayKey));
    const yesterdayMacros = sumMacros(meals.filter((m) => m.dateKey === yesterdayKey));
    return { today: todayMacros, yesterday: yesterdayMacros };
  }, [meals]);

  return (
    <div className="space-y-5 pb-28 lg:pb-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {isEn ? 'Insights' : 'Estadísticas'}
          </h1>
          <p className="text-xs sm:text-sm text-[#8A8A94] dark:text-[#71717A]">
            {isEn
              ? 'Built exclusively from your real logged records.'
              : 'Generadas únicamente con tus registros reales.'}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
          {[7, 14].map((d) => (
            <button
              key={d}
              onClick={() => setRangeDays(d as 7 | 14)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                rangeDays === d
                  ? 'bg-white dark:bg-[#17171B] shadow-sm'
                  : 'text-[#5E5E66] dark:text-[#A1A1AA]'
              }`}
            >
              {d} {isEn ? 'days' : 'días'}
            </button>
          ))}
        </div>
      </header>

      {!hasAnyData ? (
        <div className="surface-card rounded-3xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] mx-auto flex items-center justify-center text-[#8A8A94]">
            <BarChart3 className="w-5 h-5" />
          </div>
          <h2 className="font-display text-base font-semibold">
            {isEn ? 'No data to chart yet' : 'Todavía no hay datos para graficar'}
          </h2>
          <p className="text-xs text-[#8A8A94] max-w-sm mx-auto leading-relaxed">
            {isEn
              ? 'We do not display sample statistics. Log your first meal or glass of water to unlock real trends.'
              : 'No mostramos estadísticas ficticias. Registra tu primera comida o vaso de agua para ver tu evolución real.'}
          </p>
          <button
            onClick={() => setActiveTab('scan')}
            className="mt-2 min-h-[42px] px-5 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold"
          >
            {isEn ? 'Scan first meal' : 'Escanear primera comida'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Averages over active logged days */}
          <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: isEn ? 'Avg energy' : 'Energía media', value: `${averages.calories} kcal`, accent: '' },
              { label: isEn ? 'Protein' : 'Proteína', value: `${averages.protein} g`, accent: 'text-[#D95E50]' },
              { label: isEn ? 'Carbs' : 'Carbs', value: `${averages.carbs} g`, accent: 'text-[#D48A3B]' },
              { label: isEn ? 'Fat' : 'Grasa', value: `${averages.fat} g`, accent: 'text-[#4D7FBF]' },
              { label: isEn ? 'Fiber' : 'Fibra', value: `${averages.fiber} g`, accent: 'text-[#4D8C6D]' },
            ].map((kpi) => (
              <div key={kpi.label} className="surface-card rounded-2xl p-4">
                <p className={`text-[11px] font-medium ${kpi.accent || 'text-[#8A8A94]'}`}>
                  {kpi.label}
                </p>
                <p className="font-display text-lg font-bold tabular-nums mt-1">{kpi.value}</p>
                <p className="text-[10px] text-[#8A8A94] mt-0.5">
                  {activeDays.length > 0
                    ? isEn
                      ? `across ${activeDays.length} active day${activeDays.length > 1 ? 's' : ''}`
                      : `en ${activeDays.length} día${activeDays.length > 1 ? 's' : ''} registrado${activeDays.length > 1 ? 's' : ''}`
                    : isEn
                      ? 'no meal days'
                      : 'sin días de comidas'}
                </p>
              </div>
            ))}
          </section>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="surface-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold">
                {isEn ? 'Estimated energy (kcal)' : 'Energía estimada (kcal)'}
              </h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="kcalGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#111113" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#111113" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 14, border: '1px solid rgba(0,0,0,0.08)', fontSize: 12 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="calories"
                      name="kcal"
                      stroke="#4D8C6D"
                      strokeWidth={2.2}
                      fill="url(#kcalGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="surface-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold">
                {isEn ? 'Macronutrients evolution (g)' : 'Evolución de macronutrientes (g)'}
              </h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 14, border: '1px solid rgba(0,0,0,0.08)', fontSize: 12 }}
                    />
                    <Bar dataKey="protein" name={isEn ? 'Protein' : 'Proteína'} fill="#D95E50" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="carbs" name="Carbs" fill="#D48A3B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="fat" name={isEn ? 'Fat' : 'Grasa'} fill="#4D7FBF" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="surface-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold">
                {isEn ? 'Hydration (ml)' : 'Evolución de hidratación (ml)'}
              </h2>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(val) => [`${val} ml`, isEn ? 'Water' : 'Agua']}
                      contentStyle={{ borderRadius: 14, border: '1px solid rgba(0,0,0,0.08)', fontSize: 12 }}
                    />
                    <Bar dataKey="waterMl" fill="#2D87C8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="surface-card rounded-3xl p-5 space-y-4">
              <h2 className="font-display text-sm font-semibold">
                {isEn ? 'Today vs yesterday' : 'Comparación: hoy vs ayer'}
              </h2>
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07] text-sm">
                {[
                  { label: isEn ? 'Energy (kcal)' : 'Energía (kcal)', a: Math.round(comparison.today.calories), b: Math.round(comparison.yesterday.calories) },
                  { label: isEn ? 'Protein (g)' : 'Proteínas (g)', a: Math.round(comparison.today.protein), b: Math.round(comparison.yesterday.protein) },
                  { label: isEn ? 'Carbs (g)' : 'Carbohidratos (g)', a: Math.round(comparison.today.carbs), b: Math.round(comparison.yesterday.carbs) },
                  { label: isEn ? 'Fat (g)' : 'Grasas (g)', a: Math.round(comparison.today.fat), b: Math.round(comparison.yesterday.fat) },
                  { label: isEn ? 'Fiber (g)' : 'Fibra (g)', a: Math.round(comparison.today.fiber), b: Math.round(comparison.yesterday.fiber) },
                ].map((row) => (
                  <div key={row.label} className="py-2.5 flex items-center justify-between tabular-nums">
                    <span className="text-[#5E5E66] dark:text-[#A1A1AA]">{row.label}</span>
                    <div className="flex items-center gap-4">
                      <span className="text-xs text-[#8A8A94]">
                        {isEn ? 'Yest' : 'Ayer'}: {row.b}
                      </span>
                      <span className="font-semibold w-14 text-right">{row.a}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

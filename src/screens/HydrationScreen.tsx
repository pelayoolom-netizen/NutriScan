import React, { useMemo, useState } from 'react';
import { ArrowLeft, Droplets, Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { MacroRing } from '../components/MacroRing';
import { formatLongDate, formatTime, formatWeekdayDay, getRecentDateKeys, toDateKey } from '../utils/date';
import { formatVolume } from '../utils/nutrition';

export const HydrationScreen: React.FC = () => {
  const {
    profile,
    hydration,
    selectedDate,
    addHydration,
    deleteHydration,
    updateProfile,
    setSubView,
    showToast,
  } = useApp();

  const isEn = profile.language === 'en';
  const [customAmount, setCustomAmount] = useState('350');
  const [refInput, setRefInput] = useState(String(profile.waterReferenceMl || 2000));

  const dayEntries = useMemo(
    () =>
      hydration
        .filter((h) => h.dateKey === selectedDate)
        .sort((a, b) => b.loggedAtMs - a.loggedAtMs),
    [hydration, selectedDate]
  );

  const dayTotalMl = useMemo(
    () => dayEntries.reduce((sum, h) => sum + h.amountMl, 0),
    [dayEntries]
  );

  const progress =
    profile.waterReferenceMl > 0
      ? Math.min(1, dayTotalMl / profile.waterReferenceMl)
      : 0;

  const weeklyData = useMemo(() => {
    const keys = getRecentDateKeys(toDateKey(), 7);
    return keys.map((dk) => {
      const total = hydration
        .filter((h) => h.dateKey === dk)
        .reduce((sum, h) => sum + h.amountMl, 0);
      return {
        label: formatWeekdayDay(dk, profile.language),
        ml: total,
      };
    });
  }, [hydration, profile.language]);

  const handleQuickAdd = async (amount: number, label: string) => {
    await addHydration(amount, label, selectedDate);
    showToast(`+${amount} ml`, 'success');
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(Number(customAmount));
    if (!Number.isFinite(val) || val < 10 || val > 5000) {
      showToast(isEn ? 'Enter a valid amount (10-5000 ml)' : 'Introduce una cantidad válida (10-5000 ml)', 'error');
      return;
    }
    await handleQuickAdd(val, isEn ? 'Custom water' : 'Cantidad personalizada');
  };

  const handleSaveRef = async () => {
    const val = Math.max(0, Math.min(10000, Math.round(Number(refInput) || 2000)));
    await updateProfile({ waterReferenceMl: val });
    showToast(isEn ? 'Reference updated' : 'Referencia actualizada', 'success');
  };

  return (
    <div className="space-y-5 pb-28 lg:pb-10">
      <header className="flex items-center gap-3">
        <button
          onClick={() => setSubView(null)}
          aria-label={isEn ? 'Back' : 'Volver'}
          className="min-w-[44px] min-h-[44px] rounded-full surface-card flex items-center justify-center shrink-0 active:scale-95"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold leading-tight">
            {isEn ? 'Hydration' : 'Hidratación'}
          </h1>
          <p className="text-xs text-[#8A8A94] dark:text-[#71717A] capitalize">
            {formatLongDate(selectedDate, profile.language)}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-4">
          <section className="surface-card rounded-3xl p-6 flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#8A8A94]">
                {isEn ? 'Daily total' : 'Total diario'}
              </p>
              <p className="font-display text-4xl font-bold tabular-nums">
                {formatVolume(dayTotalMl, profile.unitSystem)}
              </p>
              <p className="text-xs text-[#8A8A94]">
                {isEn
                  ? `Optional reference: ${formatVolume(profile.waterReferenceMl, profile.unitSystem)}`
                  : `Referencia orientativa: ${formatVolume(profile.waterReferenceMl, profile.unitSystem)}`}
              </p>
            </div>
            <MacroRing size={104} strokeWidth={10} progress={progress} color="#2D87C8">
              <Droplets className="w-5 h-5 text-[#2D87C8]" />
              <span className="text-[11px] font-semibold tabular-nums mt-0.5">
                {Math.round(progress * 100)}%
              </span>
            </MacroRing>
          </section>

          <section className="surface-card rounded-3xl p-5 space-y-4">
            <h2 className="font-display text-sm font-semibold">
              {isEn ? 'Quick log' : 'Añadir agua'}
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { ml: 200, label: isEn ? 'Small cup' : 'Taza (200)' },
                { ml: 250, label: isEn ? 'Glass (250)' : 'Vaso (250)' },
                { ml: 500, label: isEn ? 'Bottle (500)' : 'Botella (500)' },
              ].map((preset) => (
                <button
                  key={preset.ml}
                  onClick={() => void handleQuickAdd(preset.ml, preset.label)}
                  className="min-h-[56px] rounded-2xl bg-[#2D87C8]/10 hover:bg-[#2D87C8]/18 text-[#2D87C8] flex flex-col items-center justify-center transition-colors active:scale-95"
                >
                  <span className="text-sm font-bold tabular-nums">+{preset.ml} ml</span>
                  <span className="text-[10px] opacity-80">{preset.label}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleCustomSubmit} className="flex gap-2">
              <input
                type="number"
                min={10}
                max={5000}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder="ml"
                className="flex-1 h-11 px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm tabular-nums focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 px-5 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {isEn ? 'Add' : 'Añadir'}
              </button>
            </form>
          </section>

          <section className="surface-card rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold">
              {isEn ? 'Optional daily reference' : 'Referencia diaria (opcional)'}
            </h2>
            <p className="text-xs text-[#8A8A94]">
              {isEn
                ? 'This is a gentle visual guide, never a mandatory requirement.'
                : 'Es solo una guía visual configurable, nunca un objetivo obligatorio.'}
            </p>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                max={10000}
                step={250}
                value={refInput}
                onChange={(e) => setRefInput(e.target.value)}
                className="flex-1 h-11 px-4 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleSaveRef()}
                className="h-11 px-4 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-semibold"
              >
                {isEn ? 'Save' : 'Guardar'}
              </button>
            </div>
          </section>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <section className="surface-card rounded-3xl p-5 space-y-4">
            <h2 className="font-display text-sm font-semibold">
              {isEn ? 'Last 7 days (real logs)' : 'Últimos 7 días (registros reales)'}
            </h2>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8A8A94' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val} ml`, isEn ? 'Water' : 'Agua']}
                    contentStyle={{
                      borderRadius: 14,
                      border: '1px solid rgba(0,0,0,0.08)',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="ml" fill="#2D87C8" radius={[8, 8, 8, 8]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="surface-card rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold">
              {isEn ? 'Entries for this day' : 'Registros del día'}
            </h2>
            {dayEntries.length === 0 ? (
              <p className="text-xs text-[#8A8A94] py-4 text-center">
                {isEn ? 'No water logged on this date.' : 'Aún no hay registros de agua en esta fecha.'}
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {dayEntries.map((entry) => (
                  <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-[#2D87C8]/10 text-[#2D87C8] flex items-center justify-center shrink-0">
                        <Droplets className="w-4 h-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold tabular-nums">
                          {formatVolume(entry.amountMl, profile.unitSystem)}
                        </p>
                        <p className="text-xs text-[#8A8A94]">
                          {entry.label} · {formatTime(entry.loggedAtMs, profile.language)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => void deleteHydration(entry.id)}
                      aria-label={isEn ? 'Delete entry' : 'Eliminar registro'}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8A8A94] hover:text-[#D95E50]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

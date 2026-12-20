import React from 'react';
import type { Language } from '../models/types';
import { formatShortWeekday, getRecentDateKeys, isToday, parseDateKey, toDateKey } from '../utils/date';

interface DateStripProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  language: Language;
  mealsByDate?: Record<string, number>;
}

export const DateStrip: React.FC<DateStripProps> = ({
  selectedDate,
  onSelectDate,
  language,
  mealsByDate = {},
}) => {
  const today = toDateKey();
  const days = getRecentDateKeys(today, 7);

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((dk) => {
        const active = dk === selectedDate;
        const d = parseDateKey(dk);
        const dayNum = d.getDate();
        const hasEntries = (mealsByDate[dk] ?? 0) > 0;
        const todayFlag = isToday(dk);

        return (
          <button
            key={dk}
            onClick={() => onSelectDate(dk)}
            aria-label={dk}
            aria-pressed={active}
            className={`min-h-[60px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
              active
                ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113] shadow-sm'
                : 'text-[#5E5E66] dark:text-[#A1A1AA] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
            }`}
          >
            <span className={`text-[11px] font-medium ${active ? 'opacity-80' : 'text-[#8A8A94] dark:text-[#71717A]'}`}>
              {formatShortWeekday(dk, language)}
            </span>
            <span className="text-[15px] font-semibold tabular-nums leading-none">
              {dayNum}
            </span>
            <span
              className={`w-1 h-1 rounded-full ${
                hasEntries
                  ? active
                    ? 'bg-white dark:bg-[#111113]'
                    : 'bg-[#4D8C6D]'
                  : todayFlag
                    ? active
                      ? 'bg-white/60 dark:bg-[#111113]/60'
                      : 'bg-[#111113]/30 dark:bg-white/30'
                    : 'bg-transparent'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
};

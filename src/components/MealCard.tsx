import React from 'react';
import { Camera, ChevronRight, PenLine, UtensilsCrossed } from 'lucide-react';
import type { Language, MealRecord } from '../models/types';
import { formatTime } from '../utils/date';
import { mealTypeLabel } from '../utils/i18n';

interface MealCardProps {
  meal: MealRecord;
  language: Language;
  onClick: () => void;
}

export const MealCard: React.FC<MealCardProps> = ({ meal, language, onClick }) => {
  const SourceIcon =
    meal.source === 'scan'
      ? Camera
      : meal.source === 'recipe'
        ? UtensilsCrossed
        : PenLine;

  return (
    <button
      onClick={onClick}
      className="surface-card w-full rounded-2xl p-3.5 text-left flex items-center gap-3.5 active:scale-[0.99] transition-transform"
    >
      <div className="w-12 h-12 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center shrink-0 text-[#111113] dark:text-[#F4F4F6]">
        <SourceIcon className="w-5 h-5" strokeWidth={1.7} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="font-display text-[15px] font-semibold truncate">
            {meal.title}
          </h4>
          <span className="text-[13px] font-semibold tabular-nums whitespace-nowrap shrink-0">
            ~{Math.round(meal.calories)} kcal
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-[#8A8A94] dark:text-[#71717A] mt-0.5 truncate">
          <span>{mealTypeLabel(meal.mealType, language)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatTime(meal.updatedAtMs, language)}</span>
          {meal.confidence === 'low' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#C46B2E]">
                {language === 'en' ? 'Review' : 'Revisar'}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#5E5E66] dark:text-[#A1A1AA] mt-2 tabular-nums">
          <span>
            <strong className="text-[#D95E50] font-semibold">P</strong> {Math.round(meal.protein)}g
          </span>
          <span>
            <strong className="text-[#D48A3B] font-semibold">C</strong> {Math.round(meal.carbs)}g
          </span>
          <span>
            <strong className="text-[#4D7FBF] font-semibold">G</strong> {Math.round(meal.fat)}g
          </span>
          <span className="hidden sm:inline">
            <strong className="text-[#4D8C6D] font-semibold">F</strong> {Math.round(meal.fiber)}g
          </span>
        </div>
      </div>

      <ChevronRight className="w-4 h-4 text-[#8A8A94] shrink-0" />
    </button>
  );
};

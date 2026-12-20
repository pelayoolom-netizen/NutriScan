import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Send, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AssistantMessage } from '../models/types';
import { ApiRequestError, sendAssistantMessage } from '../services/api';
import { generateId, sumMacros } from '../utils/nutrition';

export const AssistantScreen: React.FC = () => {
  const { profile, meals, hydration, selectedDate, setSubView } = useApp();
  const isEn = profile.language === 'en';

  const [shareDiary, setShareDiary] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const diarySummary = useMemo(() => {
    const dayMeals = meals.filter((m) => m.dateKey === selectedDate);
    const macros = sumMacros(dayMeals);
    const waterMl = hydration
      .filter((h) => h.dateKey === selectedDate)
      .reduce((s, h) => s + h.amountMl, 0);

    const lines = [
      `Selected date: ${selectedDate}`,
      `Estimated daily totals: ~${Math.round(macros.calories)} kcal, Protein ${Math.round(macros.protein)}g, Carbs ${Math.round(macros.carbs)}g, Fat ${Math.round(macros.fat)}g, Fiber ${Math.round(macros.fiber)}g, Hydration ${waterMl} ml.`,
    ];
    if (dayMeals.length > 0) {
      lines.push('Logged meals:');
      dayMeals.slice(0, 12).forEach((m) => {
        lines.push(
          `- ${m.mealType}: ${m.title} (~${Math.round(m.calories)} kcal, P ${Math.round(m.protein)}g, C ${Math.round(m.carbs)}g, G ${Math.round(m.fat)}g, F ${Math.round(m.fiber)}g)`
        );
      });
    } else {
      lines.push('No meals logged yet on this date.');
    }
    return lines.join('\n');
  }, [meals, hydration, selectedDate]);

  const starters = isEn
    ? [
        'Explain the nutritional balance of my day so far',
        'What foods are rich in fiber and plant protein?',
        'Suggest varied balanced dinner combinations',
      ]
    : [
        'Explícame el equilibrio nutricional de lo que llevo hoy',
        '¿Qué alimentos aportan fibra y proteína de calidad?',
        'Propón combinaciones variadas y equilibradas para cenar',
      ];

  const send = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    setInput('');
    setError(null);
    const userMsg: AssistantMessage = {
      id: generateId('msg'),
      role: 'user',
      content,
      createdAtMs: Date.now(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const reply = await sendAssistantMessage({
        messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        language: profile.language,
        shareDiary,
        diarySummary: shareDiary ? diarySummary : undefined,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: generateId('msg'),
          role: 'assistant',
          content: reply,
          createdAtMs: Date.now(),
        },
      ]);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : isEn
            ? 'Could not reach the nutrition assistant.'
            : 'No se pudo obtener respuesta del asistente.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100dvh-140px)] pb-24 lg:pb-8">
      <header className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSubView(null)}
            aria-label={isEn ? 'Back' : 'Volver'}
            className="min-w-[44px] min-h-[44px] rounded-full surface-card flex items-center justify-center shrink-0 active:scale-95"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              {isEn ? 'Nutrition Assistant' : 'Asistente nutricional'}
            </h1>
            <p className="text-xs text-[#8A8A94]">
              {isEn ? 'Educational guidance powered by Gemini' : 'Información educativa impulsada por Gemini'}
            </p>
          </div>
        </div>
      </header>

      {/* Consent toggle for diary access */}
      <div className="surface-card rounded-2xl p-3.5 mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold">
            {isEn ? 'Allow reading today’s diary' : 'Compartir mi diario de hoy'}
          </p>
          <p className="text-[11px] text-[#8A8A94] truncate">
            {isEn
              ? `Date: ${selectedDate} · You control access`
              : `Fecha: ${selectedDate} · Solo informativo`}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={shareDiary}
          onClick={() => setShareDiary((v) => !v)}
          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
            shareDiary ? 'bg-[#4D8C6D]' : 'bg-black/15 dark:bg-white/20'
          }`}
        >
          <span
            className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
              shareDiary ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Messages area */}
      <div className="flex-1 space-y-3 mb-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <div className="surface-card rounded-3xl p-5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#4D8C6D] shrink-0 mt-0.5" />
              <p className="text-xs text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                {isEn
                  ? 'This assistant explains nutrients, meal balance, and food combinations. It does not recommend restrictive diets, calorie deficits, fasting, weight targets, or medical diagnoses.'
                  : 'Este asistente explica nutrientes, composición de comidas y combinaciones variadas. No recomienda dietas restrictivas, déficits calóricos, ayunos, objetivos de peso ni sustituye a un profesional sanitario.'}
              </p>
            </div>
            <div className="space-y-2">
              {starters.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => void send(prompt)}
                  className="surface-card w-full rounded-2xl p-3.5 text-left text-sm font-medium hover:bg-[#EFEEEA] dark:hover:bg-[#222228] transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
                    : 'surface-card'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="surface-card rounded-2xl px-4 py-3 inline-flex items-center gap-2 text-xs text-[#8A8A94]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {isEn ? 'Thinking...' : 'Analizando...'}
            </div>
          </div>
        )}

        {error && (
          <div className="surface-card rounded-2xl p-3.5 text-xs text-[#D95E50]">
            {error}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="flex items-center gap-2 sticky bottom-20 lg:bottom-4 pt-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            isEn ? 'Ask about nutrients or meals...' : 'Pregunta sobre nutrientes o comidas...'
          }
          maxLength={1000}
          className="flex-1 h-12 px-4 rounded-2xl surface-card text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#111113]/20 dark:focus:ring-white/25"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label={isEn ? 'Send' : 'Enviar'}
          className="w-12 h-12 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-95 transition-transform"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

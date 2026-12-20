import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search, UtensilsCrossed, X } from 'lucide-react';
import type { ExternalFoodResult, Language } from '../models/types';
import { searchFoods } from '../services/api';
import { searchReferenceFoods } from '../utils/nutritionEngine';

interface FoodPickerModalProps {
  open: boolean;
  language: Language;
  initialQuery?: string;
  title: string;
  onClose: () => void;
  onSelect: (food: ExternalFoodResult) => void;
}

export const FoodPickerModal: React.FC<FoodPickerModalProps> = ({
  open,
  language,
  initialQuery = '',
  title,
  onClose,
  onSelect,
}) => {
  const isEn = language === 'en';
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<ExternalFoodResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setError(null);
    if (initialQuery.trim().length >= 2) {
      void runSearch(initialQuery.trim());
    } else {
      const quick = searchReferenceFoods('arroz', language).map((r) => ({
        id: `ref-${r.key}`,
        name: isEn ? r.nameEn : r.nameEs,
        brand: r.source,
        servingSize: '100 g',
        imageUrl: '',
        source: r.source,
        per100g: r.per100g,
      }));
      setResults(quick);
    }
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialQuery]);

  if (!open) return null;

  const runSearch = async (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const resp = await searchFoods(clean, language, ctrl.signal);
      setResults(resp.results);
      if (resp.error) setError(resp.error);
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        setError(
          isEn
            ? 'Could not search right now.'
            : 'No se pudo consultar la base de datos ahora mismo.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="surface-card w-full max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-3 px-4 pb-3 border-b border-black/[0.06] dark:border-white/[0.07] shrink-0">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold truncate">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'Cerrar'}
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EFEEEA] dark:hover:bg-[#222228]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query);
            }}
            className="flex gap-2 mt-3"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#8A8A94] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isEn ? 'Search BEDCA, USDA, Open Food Facts...' : 'Buscar en BEDCA, USDA, Open Food Facts...'}
                className="w-full h-11 pl-10 pr-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || query.trim().length < 2}
              className="h-11 px-4 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold shrink-0 disabled:opacity-40"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : isEn ? 'Search' : 'Buscar'}
            </button>
          </form>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 pb-safe space-y-2">
          {error && (
            <p className="text-xs text-[#C46B2E] px-1">{error}</p>
          )}
          {!loading && results.length === 0 ? (
            <p className="text-xs text-[#8A8A94] text-center py-8">
              {isEn
                ? 'No matches found. Try a broader Spanish or English ingredient name.'
                : 'Sin coincidencias. Prueba un término más general.'}
            </p>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item);
                  onClose();
                }}
                className="w-full p-3 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] hover:bg-[#EFEEEA] dark:hover:bg-[#2B2B33] text-left flex items-center gap-3 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#17171B] overflow-hidden flex items-center justify-center shrink-0">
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
                  <p className="text-[11px] text-[#8A8A94] tabular-nums truncate">
                    {item.source === 'openfoodfacts' ? 'Open Food Facts' : item.source}
                    {item.brand && !item.brand.startsWith(item.source) ? ` · ${item.brand}` : ''}
                    {' · '}
                    {item.per100g.calories} kcal / 100g · P {item.per100g.protein}g · C {item.per100g.carbs}g · G {item.per100g.fat}g
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

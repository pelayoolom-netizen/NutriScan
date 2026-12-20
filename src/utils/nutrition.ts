import type { FoodItem, MacroTotals, UnitSystem } from '../models/types';

export function emptyMacros(): MacroTotals {
  return {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sugar: 0,
    sodiumMg: 0,
  };
}

export function round1(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 10) / 10;
}

export function sumMacros(items: Array<Partial<MacroTotals>>): MacroTotals {
  return items.reduce<MacroTotals>(
    (acc, item) => ({
      calories: Math.round(acc.calories + (Number(item.calories) || 0)),
      protein: round1(acc.protein + (Number(item.protein) || 0)),
      carbs: round1(acc.carbs + (Number(item.carbs) || 0)),
      fat: round1(acc.fat + (Number(item.fat) || 0)),
      fiber: round1(acc.fiber + (Number(item.fiber) || 0)),
      sugar: round1(acc.sugar + (Number(item.sugar) || 0)),
      sodiumMg: Math.round(acc.sodiumMg + (Number(item.sodiumMg) || 0)),
    }),
    emptyMacros()
  );
}

export function scaleFoodItem(item: FoodItem, newGrams: number): FoodItem {
  const safeNew = Math.max(0, Math.min(5000, newGrams));
  const oldGrams = item.quantityGrams > 0 ? item.quantityGrams : 100;
  const ratio = safeNew / oldGrams;
  return {
    ...item,
    quantityGrams: Math.round(safeNew),
    calories: Math.round(item.calories * ratio),
    protein: round1(item.protein * ratio),
    carbs: round1(item.carbs * ratio),
    fat: round1(item.fat * ratio),
    fiber: round1(item.fiber * ratio),
    sugar: round1((item.sugar ?? 0) * ratio),
    sodiumMg: Math.round((item.sodiumMg ?? 0) * ratio),
  };
}

export function scalePer100g(per100g: MacroTotals, grams: number): MacroTotals {
  const factor = Math.max(0, grams) / 100;
  return {
    calories: Math.round(per100g.calories * factor),
    protein: round1(per100g.protein * factor),
    carbs: round1(per100g.carbs * factor),
    fat: round1(per100g.fat * factor),
    fiber: round1(per100g.fiber * factor),
    sugar: round1(per100g.sugar * factor),
    sodiumMg: Math.round(per100g.sodiumMg * factor),
  };
}

export function formatWeight(grams: number, units: UnitSystem): string {
  if (units === 'imperial') {
    const oz = grams * 0.035274;
    return `${oz >= 10 ? Math.round(oz) : round1(oz)} oz`;
  }
  return `${Math.round(grams)} g`;
}

export function formatVolume(ml: number, units: UnitSystem): string {
  if (units === 'imperial') {
    const oz = ml * 0.033814;
    return `${Math.round(oz)} fl oz`;
  }
  if (ml >= 1000) {
    return `${(ml / 1000).toFixed(ml % 1000 === 0 ? 1 : 2)} L`;
  }
  return `${Math.round(ml)} ml`;
}

/**
 * Compresses and resizes a photo from camera/gallery on an offscreen canvas so
 * Gemini uploads are fast, sharp, and memory-safe on iPhone Safari.
 */
export async function optimizeImageToBase64(
  source: File | Blob | string,
  maxDimension = 1280,
  quality = 0.82
): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
    if (typeof source === 'string') {
      el.src = source;
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        el.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
      reader.readAsDataURL(source);
    }
  });

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDimension / Math.max(width, height, 1));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo preparar la imagen.');
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const mimeType = 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
  return { base64, mimeType, dataUrl };
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function exportAsCSV(
  rows: Array<Record<string, string | number>>
): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\n');
}

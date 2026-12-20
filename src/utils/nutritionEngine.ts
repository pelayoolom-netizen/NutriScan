import type {
  CookingCategory,
  EnergyCoherenceCheck,
  FoodItem,
  FoodState,
  Language,
  MacroTotals,
  NutritionSource,
} from '../models/types.ts';

export interface ReferenceFoodEntry {
  key: string;
  nameEs: string;
  nameEn: string;
  aliases: string[];
  category: CookingCategory;
  defaultState: FoodState;
  source: 'BEDCA' | 'USDA';
  per100g: MacroTotals;
}

/**
 * Curated per-100g nutritional reference table aligned with BEDCA (Spanish
 * food composition database) and USDA FoodData Central. Used by the
 * deterministic calculation engine whenever Gemini identifies a matching food
 * so macros are grounded in reliable reference values rather than guesses.
 */
export const NUTRITION_REFERENCE: ReferenceFoodEntry[] = [
  // Oils & Fats
  {
    key: 'olive_oil',
    nameEs: 'Aceite de oliva virgen extra',
    nameEn: 'Extra virgin olive oil',
    aliases: ['aceite de oliva', 'aceite', 'aove', 'olive oil', 'extra virgin olive oil'],
    category: 'fat',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 884, protein: 0, carbs: 0, fat: 100, saturatedFat: 13.8, fiber: 0, sugar: 0, sodiumMg: 2 },
  },
  {
    key: 'butter',
    nameEs: 'Mantequilla',
    nameEn: 'Butter',
    aliases: ['mantequilla', 'butter'],
    category: 'fat',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 717, protein: 0.9, carbs: 0.1, fat: 81.1, saturatedFat: 51.4, fiber: 0, sugar: 0.1, sodiumMg: 11 },
  },
  // Grains & Rice
  {
    key: 'white_rice_cooked',
    nameEs: 'Arroz blanco cocido',
    nameEn: 'Cooked white rice',
    aliases: ['arroz cocido', 'arroz blanco cocido', 'arroz blanco', 'arroz paella', 'cooked white rice', 'white rice'],
    category: 'grain',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, saturatedFat: 0.1, fiber: 0.4, sugar: 0.1, sodiumMg: 1 },
  },
  {
    key: 'white_rice_raw',
    nameEs: 'Arroz blanco crudo',
    nameEn: 'Raw white rice',
    aliases: ['arroz crudo', 'arroz en seco', 'raw white rice', 'dry rice'],
    category: 'grain',
    defaultState: 'raw',
    source: 'BEDCA',
    per100g: { calories: 360, protein: 6.7, carbs: 79, fat: 0.6, saturatedFat: 0.2, fiber: 1.3, sugar: 0.1, sodiumMg: 5 },
  },
  {
    key: 'brown_rice_cooked',
    nameEs: 'Arroz integral cocido',
    nameEn: 'Cooked brown rice',
    aliases: ['arroz integral cocido', 'arroz integral', 'brown rice'],
    category: 'grain',
    defaultState: 'cooked',
    source: 'USDA',
    per100g: { calories: 123, protein: 2.7, carbs: 25.6, fat: 1, saturatedFat: 0.2, fiber: 1.6, sugar: 0.2, sodiumMg: 4 },
  },
  {
    key: 'quinoa_cooked',
    nameEs: 'Quinoa cocida',
    nameEn: 'Cooked quinoa',
    aliases: ['quinoa cocida', 'quinoa', 'cooked quinoa'],
    category: 'grain',
    defaultState: 'cooked',
    source: 'USDA',
    per100g: { calories: 120, protein: 4.4, carbs: 21.3, fat: 1.9, saturatedFat: 0.2, fiber: 2.8, sugar: 0.9, sodiumMg: 7 },
  },
  {
    key: 'oats_dry',
    nameEs: 'Copos de avena',
    nameEn: 'Rolled oats',
    aliases: ['avena', 'copos de avena', 'oats', 'rolled oats'],
    category: 'grain',
    defaultState: 'dry',
    source: 'BEDCA',
    per100g: { calories: 379, protein: 13.2, carbs: 67.7, fat: 6.5, saturatedFat: 1.2, fiber: 10.1, sugar: 1, sodiumMg: 6 },
  },
  // Pasta
  {
    key: 'pasta_cooked',
    nameEs: 'Pasta cocida',
    nameEn: 'Cooked pasta',
    aliases: ['pasta cocida', 'macarrones', 'espaguetis', 'pasta', 'tallarines', 'fideos cocidos', 'cooked pasta', 'spaghetti'],
    category: 'pasta',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 158, protein: 5.8, carbs: 30.9, fat: 0.9, saturatedFat: 0.2, fiber: 1.8, sugar: 0.6, sodiumMg: 1 },
  },
  {
    key: 'pasta_raw',
    nameEs: 'Pasta seca (cruda)',
    nameEn: 'Dry pasta',
    aliases: ['pasta cruda', 'pasta seca', 'macarrones crudos', 'dry pasta'],
    category: 'pasta',
    defaultState: 'raw',
    source: 'BEDCA',
    per100g: { calories: 356, protein: 12.5, carbs: 71.2, fat: 1.5, saturatedFat: 0.3, fiber: 3.2, sugar: 2.7, sodiumMg: 6 },
  },
  // Bread
  {
    key: 'white_bread',
    nameEs: 'Pan blanco / barra',
    nameEn: 'White bread',
    aliases: ['pan', 'pan blanco', 'barra de pan', 'pan bocadillo', 'white bread', 'baguette'],
    category: 'bread',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 265, protein: 9, carbs: 49, fat: 3.2, saturatedFat: 0.7, fiber: 2.7, sugar: 5, sodiumMg: 490 },
  },
  {
    key: 'whole_bread',
    nameEs: 'Pan integral / masa madre',
    nameEn: 'Whole grain bread',
    aliases: ['pan integral', 'tostada integral', 'masa madre', 'sourdough', 'whole wheat bread'],
    category: 'bread',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 247, protein: 10.5, carbs: 41.3, fat: 3.4, saturatedFat: 0.7, fiber: 7, sugar: 4.3, sodiumMg: 450 },
  },
  // Legumes
  {
    key: 'lentils_cooked',
    nameEs: 'Lentejas cocidas',
    nameEn: 'Cooked lentils',
    aliases: ['lentejas', 'lentejas cocidas', 'lentejas estofadas', 'cooked lentils', 'lentils'],
    category: 'legume',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 116, protein: 9, carbs: 20.1, fat: 0.4, saturatedFat: 0.1, fiber: 7.9, sugar: 1.8, sodiumMg: 2 },
  },
  {
    key: 'chickpeas_cooked',
    nameEs: 'Garbanzos cocidos',
    nameEn: 'Cooked chickpeas',
    aliases: ['garbanzos', 'garbanzos cocidos', 'chickpeas', 'cooked chickpeas'],
    category: 'legume',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 164, protein: 8.9, carbs: 27.4, fat: 2.6, saturatedFat: 0.3, fiber: 7.6, sugar: 4.8, sodiumMg: 7 },
  },
  {
    key: 'white_beans_cooked',
    nameEs: 'Alubias cocidas',
    nameEn: 'Cooked white beans',
    aliases: ['alubias', 'judias blancas', 'habichuelas', 'white beans'],
    category: 'legume',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 139, protein: 9.7, carbs: 25.1, fat: 0.4, saturatedFat: 0.1, fiber: 6.3, sugar: 0.3, sodiumMg: 2 },
  },
  // Potatoes
  {
    key: 'potato_boiled',
    nameEs: 'Patata cocida',
    nameEn: 'Boiled potato',
    aliases: ['patata cocida', 'patatas cocidas', 'patata', 'patatas', 'boiled potato', 'potato'],
    category: 'potato',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 87, protein: 1.9, carbs: 20.1, fat: 0.1, saturatedFat: 0, fiber: 1.8, sugar: 0.9, sodiumMg: 4 },
  },
  {
    key: 'potato_fried',
    nameEs: 'Patatas fritas',
    nameEn: 'French fries / fried potatoes',
    aliases: ['patatas fritas', 'patata frita', 'papas fritas', 'french fries', 'fried potatoes'],
    category: 'potato',
    defaultState: 'fried',
    source: 'BEDCA',
    per100g: { calories: 312, protein: 3.4, carbs: 41.4, fat: 14.7, saturatedFat: 2.3, fiber: 3.8, sugar: 0.3, sodiumMg: 210 },
  },
  {
    key: 'potato_raw',
    nameEs: 'Patata cruda',
    nameEn: 'Raw potato',
    aliases: ['patata cruda', 'raw potato'],
    category: 'potato',
    defaultState: 'raw',
    source: 'BEDCA',
    per100g: { calories: 77, protein: 2, carbs: 17.5, fat: 0.1, saturatedFat: 0, fiber: 2.2, sugar: 0.8, sodiumMg: 6 },
  },
  // Meat, Poultry & Cured Meats
  {
    key: 'chicken_breast_cooked',
    nameEs: 'Pechuga de pollo cocinada',
    nameEn: 'Cooked chicken breast',
    aliases: ['pechuga de pollo', 'pollo a la plancha', 'pollo cocinado', 'filete de pollo', 'pollo', 'chicken breast', 'grilled chicken'],
    category: 'meat',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 165, protein: 31, carbs: 0, fat: 3.6, saturatedFat: 1, fiber: 0, sugar: 0, sodiumMg: 74 },
  },
  {
    key: 'chicken_breast_raw',
    nameEs: 'Pechuga de pollo cruda',
    nameEn: 'Raw chicken breast',
    aliases: ['pechuga de pollo cruda', 'pollo crudo', 'raw chicken'],
    category: 'meat',
    defaultState: 'raw',
    source: 'BEDCA',
    per100g: { calories: 120, protein: 22.5, carbs: 0, fat: 2.6, saturatedFat: 0.6, fiber: 0, sugar: 0, sodiumMg: 45 },
  },
  {
    key: 'ground_beef_cooked',
    nameEs: 'Carne picada de ternera cocinada',
    nameEn: 'Cooked ground beef',
    aliases: ['carne picada', 'carne picada de ternera', 'boloñesa carne', 'ground beef', 'minced beef'],
    category: 'meat',
    defaultState: 'cooked',
    source: 'USDA',
    per100g: { calories: 250, protein: 26, carbs: 0, fat: 15, saturatedFat: 5.9, fiber: 0, sugar: 0, sodiumMg: 72 },
  },
  {
    key: 'beef_steak_cooked',
    nameEs: 'Filete de ternera a la plancha',
    nameEn: 'Grilled beef steak',
    aliases: ['ternera', 'filete de ternera', 'entrecot', 'solomillo', 'beef steak'],
    category: 'meat',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 217, protein: 29, carbs: 0, fat: 10.5, saturatedFat: 4.1, fiber: 0, sugar: 0, sodiumMg: 60 },
  },
  {
    key: 'serrano_ham',
    nameEs: 'Jamón serrano',
    nameEn: 'Serrano ham',
    aliases: ['jamon serrano', 'jamón serrano', 'jamon iberico', 'jamón ibérico', 'serrano ham'],
    category: 'meat',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 241, protein: 30.5, carbs: 0.5, fat: 13, saturatedFat: 4.4, fiber: 0, sugar: 0, sodiumMg: 1850 },
  },
  {
    key: 'chorizo',
    nameEs: 'Chorizo',
    nameEn: 'Chorizo',
    aliases: ['chorizo', 'chorizo español'],
    category: 'meat',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 380, protein: 21, carbs: 1.9, fat: 32, saturatedFat: 11.8, fiber: 0, sugar: 0.5, sodiumMg: 1200 },
  },
  // Fish & Seafood
  {
    key: 'salmon_cooked',
    nameEs: 'Salmón cocinado',
    nameEn: 'Cooked salmon',
    aliases: ['salmon', 'salmón', 'salmón a la plancha', 'salmon al horno', 'cooked salmon'],
    category: 'fish',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 206, protein: 22.1, carbs: 0, fat: 12.4, saturatedFat: 2.5, fiber: 0, sugar: 0, sodiumMg: 61 },
  },
  {
    key: 'hake_cooked',
    nameEs: 'Merluza cocinada',
    nameEn: 'Cooked hake',
    aliases: ['merluza', 'pescado blanco', 'merluza a la plancha', 'hake'],
    category: 'fish',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 109, protein: 22, carbs: 0, fat: 2.3, saturatedFat: 0.5, fiber: 0, sugar: 0, sodiumMg: 95 },
  },
  {
    key: 'tuna_canned',
    nameEs: 'Atún claro al natural',
    nameEn: 'Canned tuna in water',
    aliases: ['atun', 'atún', 'atun al natural', 'canned tuna', 'tuna'],
    category: 'fish',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 116, protein: 25.5, carbs: 0, fat: 1, saturatedFat: 0.3, fiber: 0, sugar: 0, sodiumMg: 320 },
  },
  {
    key: 'shrimp_cooked',
    nameEs: 'Gambas / langostinos cocidos',
    nameEn: 'Cooked shrimp',
    aliases: ['gambas', 'langostinos', 'shrimp', 'prawns'],
    category: 'fish',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 99, protein: 24, carbs: 0.2, fat: 0.3, saturatedFat: 0.1, fiber: 0, sugar: 0, sodiumMg: 111 },
  },
  // Eggs & Dairy
  {
    key: 'egg_whole',
    nameEs: 'Huevo entero cocinado',
    nameEn: 'Whole cooked egg',
    aliases: ['huevo', 'huevo cocido', 'huevo escalfado', 'huevo poché', 'egg', 'poached egg', 'boiled egg'],
    category: 'dairy',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 155, protein: 12.6, carbs: 1.1, fat: 10.6, saturatedFat: 3.3, fiber: 0, sugar: 1.1, sodiumMg: 124 },
  },
  {
    key: 'greek_yogurt',
    nameEs: 'Yogur griego natural',
    nameEn: 'Plain Greek yogurt',
    aliases: ['yogur griego', 'greek yogurt'],
    category: 'dairy',
    defaultState: 'ready',
    source: 'USDA',
    per100g: { calories: 97, protein: 9, carbs: 3.9, fat: 5, saturatedFat: 3.1, fiber: 0, sugar: 3.9, sodiumMg: 35 },
  },
  {
    key: 'plain_yogurt',
    nameEs: 'Yogur natural',
    nameEn: 'Plain yogurt',
    aliases: ['yogur', 'yogur natural', 'plain yogurt'],
    category: 'dairy',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3, saturatedFat: 2.1, fiber: 0, sugar: 4.7, sodiumMg: 46 },
  },
  {
    key: 'manchego_cheese',
    nameEs: 'Queso curado / manchego',
    nameEn: 'Manchego / cured cheese',
    aliases: ['queso curado', 'queso manchego', 'queso', 'manchego cheese', 'cheese'],
    category: 'dairy',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 392, protein: 25, carbs: 0.5, fat: 32, saturatedFat: 19, fiber: 0, sugar: 0.5, sodiumMg: 670 },
  },
  {
    key: 'mozzarella',
    nameEs: 'Queso mozzarella',
    nameEn: 'Mozzarella cheese',
    aliases: ['mozzarella', 'queso mozzarella', 'queso rallado'],
    category: 'dairy',
    defaultState: 'ready',
    source: 'USDA',
    per100g: { calories: 280, protein: 22, carbs: 2.2, fat: 20, saturatedFat: 13, fiber: 0, sugar: 1, sodiumMg: 627 },
  },
  // Vegetables & Sauces
  {
    key: 'tomato_sauce',
    nameEs: 'Salsa de tomate',
    nameEn: 'Tomato sauce',
    aliases: ['salsa de tomate', 'tomate frito', 'tomate triturado', 'tomato sauce'],
    category: 'sauce',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 58, protein: 1.5, carbs: 8.6, fat: 1.8, saturatedFat: 0.3, fiber: 1.6, sugar: 5.5, sodiumMg: 390 },
  },
  {
    key: 'tomato_raw',
    nameEs: 'Tomate / tomates cherry',
    nameEn: 'Tomato / cherry tomatoes',
    aliases: ['tomate', 'tomates cherry', 'tomato', 'cherry tomatoes'],
    category: 'vegetable',
    defaultState: 'raw',
    source: 'BEDCA',
    per100g: { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, saturatedFat: 0, fiber: 1.2, sugar: 2.6, sodiumMg: 5 },
  },
  {
    key: 'avocado',
    nameEs: 'Aguacate',
    nameEn: 'Avocado',
    aliases: ['aguacate', 'avocado'],
    category: 'fruit',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 160, protein: 2, carbs: 8.5, fat: 14.7, saturatedFat: 2.1, fiber: 6.7, sugar: 0.7, sodiumMg: 7 },
  },
  {
    key: 'cucumber',
    nameEs: 'Pepino',
    nameEn: 'Cucumber',
    aliases: ['pepino', 'cucumber'],
    category: 'vegetable',
    defaultState: 'raw',
    source: 'BEDCA',
    per100g: { calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, saturatedFat: 0, fiber: 0.5, sugar: 1.7, sodiumMg: 2 },
  },
  {
    key: 'mixed_salad',
    nameEs: 'Ensalada / hojas verdes',
    nameEn: 'Mixed leafy greens',
    aliases: ['lechuga', 'ensalada', 'hojas verdes', 'brotes', 'espinacas', 'salad', 'greens', 'microgreens'],
    category: 'vegetable',
    defaultState: 'raw',
    source: 'BEDCA',
    per100g: { calories: 17, protein: 1.4, carbs: 2.9, fat: 0.2, saturatedFat: 0, fiber: 1.5, sugar: 0.8, sodiumMg: 18 },
  },
  {
    key: 'onion_cooked',
    nameEs: 'Cebolla pochada',
    nameEn: 'Sautéed onion',
    aliases: ['cebolla', 'cebolla pochada', 'onion'],
    category: 'vegetable',
    defaultState: 'cooked',
    source: 'BEDCA',
    per100g: { calories: 44, protein: 1.2, carbs: 10.1, fat: 0.2, saturatedFat: 0, fiber: 1.4, sugar: 4.7, sodiumMg: 4 },
  },
  // Fruit & Nuts
  {
    key: 'banana',
    nameEs: 'Plátano',
    nameEn: 'Banana',
    aliases: ['platano', 'plátano', 'banana'],
    category: 'fruit',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, saturatedFat: 0.1, fiber: 2.6, sugar: 12.2, sodiumMg: 1 },
  },
  {
    key: 'apple',
    nameEs: 'Manzana',
    nameEn: 'Apple',
    aliases: ['manzana', 'apple'],
    category: 'fruit',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, saturatedFat: 0, fiber: 2.4, sugar: 10.4, sodiumMg: 1 },
  },
  {
    key: 'berries',
    nameEs: 'Frutos rojos / arándanos',
    nameEn: 'Mixed berries',
    aliases: ['arandanos', 'arándanos', 'frambuesas', 'moras', 'fresas', 'berries', 'blueberries', 'raspberries'],
    category: 'fruit',
    defaultState: 'ready',
    source: 'USDA',
    per100g: { calories: 54, protein: 0.9, carbs: 13, fat: 0.4, saturatedFat: 0, fiber: 4, sugar: 7.5, sodiumMg: 1 },
  },
  {
    key: 'almonds',
    nameEs: 'Almendras',
    nameEn: 'Almonds',
    aliases: ['almendras', 'almonds'],
    category: 'other',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 579, protein: 21.2, carbs: 21.6, fat: 49.9, saturatedFat: 3.8, fiber: 12.5, sugar: 4.4, sodiumMg: 1 },
  },
  {
    key: 'pumpkin_seeds',
    nameEs: 'Semillas de calabaza',
    nameEn: 'Pumpkin seeds',
    aliases: ['semillas de calabaza', 'pipas de calabaza', 'pumpkin seeds'],
    category: 'other',
    defaultState: 'ready',
    source: 'USDA',
    per100g: { calories: 559, protein: 30.2, carbs: 10.7, fat: 49, saturatedFat: 8.7, fiber: 6, sugar: 1.4, sodiumMg: 7 },
  },
  // Hidden common ingredients (used for quick confirmation cards)
  {
    key: 'heavy_cream',
    nameEs: 'Nata para cocinar',
    nameEn: 'Cooking cream',
    aliases: ['nata', 'crema de leche', 'cream', 'heavy cream'],
    category: 'dairy',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 205, protein: 2.5, carbs: 3.4, fat: 20, saturatedFat: 12.5, fiber: 0, sugar: 3.4, sodiumMg: 38 },
  },
  {
    key: 'sugar',
    nameEs: 'Azúcar blanco',
    nameEn: 'White sugar',
    aliases: ['azucar', 'azúcar', 'sugar'],
    category: 'other',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 387, protein: 0, carbs: 100, fat: 0, saturatedFat: 0, fiber: 0, sugar: 100, sodiumMg: 1 },
  },
  {
    key: 'mayonnaise',
    nameEs: 'Mayonesa',
    nameEn: 'Mayonnaise',
    aliases: ['mayonesa', 'mahonesa', 'mayonnaise'],
    category: 'sauce',
    defaultState: 'ready',
    source: 'BEDCA',
    per100g: { calories: 680, protein: 1, carbs: 0.6, fat: 75, saturatedFat: 11.7, fiber: 0, sugar: 0.6, sodiumMg: 635 },
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findReferenceFood(
  name: string,
  referenceKey?: string
): ReferenceFoodEntry | null {
  if (referenceKey) {
    const byKey = NUTRITION_REFERENCE.find((e) => e.key === referenceKey);
    if (byKey) return byKey;
  }
  const norm = normalizeText(name);
  if (!norm) return null;

  // Exact alias match first
  for (const entry of NUTRITION_REFERENCE) {
    if (entry.aliases.some((alias) => normalizeText(alias) === norm)) {
      return entry;
    }
  }
  // Substring match for longer specific phrases (prefer longest alias)
  let best: { entry: ReferenceFoodEntry; score: number } | null = null;
  for (const entry of NUTRITION_REFERENCE) {
    for (const alias of entry.aliases) {
      const a = normalizeText(alias);
      if (a.length >= 4 && norm.includes(a)) {
        if (!best || a.length > best.score) {
          best = { entry, score: a.length };
        }
      }
    }
  }
  return best?.entry ?? null;
}

export function searchReferenceFoods(query: string, lang: Language): ReferenceFoodEntry[] {
  const norm = normalizeText(query);
  if (norm.length < 2) return [];
  return NUTRITION_REFERENCE.filter((entry) => {
    const label = normalizeText(lang === 'en' ? entry.nameEn : entry.nameEs);
    return (
      label.includes(norm) ||
      entry.aliases.some((alias) => normalizeText(alias).includes(norm))
    );
  }).slice(0, 8);
}

function round1(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 10) / 10;
}

function safePos(val: unknown, fallback = 0, max = 50000): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, max);
}

/**
 * Deterministic formula strictly separating Gemini identification from math:
 *   nutrient_total = (quantityGrams / 100) * per100g_value
 */
export function computeMacrosFromPer100g(
  per100g: MacroTotals,
  quantityGrams: number
): MacroTotals {
  const factor = Math.max(0, Math.min(5000, quantityGrams)) / 100;
  return {
    calories: Math.round(safePos(per100g.calories) * factor),
    protein: round1(safePos(per100g.protein) * factor),
    carbs: round1(safePos(per100g.carbs) * factor),
    fat: round1(safePos(per100g.fat) * factor),
    saturatedFat: round1(safePos(per100g.saturatedFat ?? 0) * factor),
    fiber: round1(safePos(per100g.fiber) * factor),
    sugar: round1(safePos(per100g.sugar) * factor),
    sodiumMg: Math.round(safePos(per100g.sodiumMg) * factor),
  };
}

/**
 * Converts nutrient density per 100g when toggling between raw (dry/uncooked)
 * and cooked weight using realistic culinary hydration / yield ratios.
 */
const RAW_TO_COOKED_YIELD: Record<CookingCategory, number> = {
  grain: 2.7, // rice/quinoa absorb water (~2.7x weight)
  pasta: 2.4, // dry pasta absorbs water (~2.4x weight)
  legume: 2.5, // dry lentils/chickpeas absorb water (~2.5x weight)
  meat: 0.75, // meat shrinks ~25% losing water
  fish: 0.8, // fish shrinks ~20%
  potato: 0.96, // boiled potato loses slight water
  vegetable: 0.85, // vegetables shrink slightly
  fat: 1,
  dairy: 1,
  sauce: 1,
  bread: 1,
  fruit: 1,
  other: 1,
};

export function canToggleRawCooked(category?: CookingCategory): boolean {
  if (!category) return false;
  return Math.abs(RAW_TO_COOKED_YIELD[category] - 1) > 0.01;
}

export function convertFoodState(item: FoodItem, targetState: FoodState): FoodItem {
  const currentState = item.state ?? 'cooked';
  if (currentState === targetState) return item;
  const category = item.cookingCategory ?? 'other';
  const yieldFactor = RAW_TO_COOKED_YIELD[category] ?? 1;
  if (yieldFactor === 1) return { ...item, state: targetState };

  const basePer100g = item.per100g ?? derivePer100g(item);
  const wasUncooked = currentState === 'raw' || currentState === 'dry';
  const willBeUncooked = targetState === 'raw' || targetState === 'dry';

  if (wasUncooked === willBeUncooked) {
    return { ...item, state: targetState };
  }

  // Raw -> Cooked: per100g nutrients divide by yieldFactor (water absorbed if >1, concentrated if <1)
  // Cooked -> Raw: per100g nutrients multiply by yieldFactor
  const divisor = wasUncooked ? yieldFactor : 1 / yieldFactor;
  const nextPer100g: MacroTotals = {
    calories: Math.round(safePos(basePer100g.calories) / divisor),
    protein: round1(safePos(basePer100g.protein) / divisor),
    carbs: round1(safePos(basePer100g.carbs) / divisor),
    fat: round1(safePos(basePer100g.fat) / divisor),
    saturatedFat: round1(safePos(basePer100g.saturatedFat ?? 0) / divisor),
    fiber: round1(safePos(basePer100g.fiber) / divisor),
    sugar: round1(safePos(basePer100g.sugar) / divisor),
    sodiumMg: Math.round(safePos(basePer100g.sodiumMg) / divisor),
  };

  return recalculateIngredient(
    {
      ...item,
      state: targetState,
      per100g: nextPer100g,
      nutritionSource: item.nutritionSource === 'BEDCA' || item.nutritionSource === 'USDA' ? 'ai_estimate' : item.nutritionSource,
    },
    item.quantityGrams
  );
}

export function derivePer100g(item: FoodItem): MacroTotals {
  const g = item.quantityGrams > 0 ? item.quantityGrams : 100;
  const inv = 100 / g;
  return {
    calories: Math.round(safePos(item.calories) * inv),
    protein: round1(safePos(item.protein) * inv),
    carbs: round1(safePos(item.carbs) * inv),
    fat: round1(safePos(item.fat) * inv),
    saturatedFat: round1(safePos(item.saturatedFat ?? 0) * inv),
    fiber: round1(safePos(item.fiber) * inv),
    sugar: round1(safePos(item.sugar ?? 0) * inv),
    sodiumMg: Math.round(safePos(item.sodiumMg ?? 0) * inv),
  };
}

export function recalculateIngredient(item: FoodItem, newGrams: number): FoodItem {
  const safeGrams = Math.max(0, Math.min(5000, Math.round(newGrams)));
  const per100g = item.per100g ?? derivePer100g(item);
  const macros = computeMacrosFromPer100g(per100g, safeGrams);
  return {
    ...item,
    quantityGrams: safeGrams,
    per100g,
    calories: macros.calories,
    protein: macros.protein,
    carbs: macros.carbs,
    fat: macros.fat,
    saturatedFat: macros.saturatedFat,
    fiber: macros.fiber,
    sugar: macros.sugar,
    sodiumMg: macros.sodiumMg,
  };
}

export function sumIngredientMacros(items: Array<Partial<MacroTotals>>): MacroTotals {
  return items.reduce<MacroTotals>(
    (acc, item) => ({
      calories: Math.round(acc.calories + safePos(item.calories)),
      protein: round1(acc.protein + safePos(item.protein)),
      carbs: round1(acc.carbs + safePos(item.carbs)),
      fat: round1(acc.fat + safePos(item.fat)),
      saturatedFat: round1((acc.saturatedFat ?? 0) + safePos(item.saturatedFat ?? 0)),
      fiber: round1(acc.fiber + safePos(item.fiber)),
      sugar: round1(acc.sugar + safePos(item.sugar)),
      sodiumMg: Math.round(acc.sodiumMg + safePos(item.sodiumMg)),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, saturatedFat: 0, fiber: 0, sugar: 0, sodiumMg: 0 }
  );
}

/**
 * Verifies approximate energy coherence using Atwater factors:
 * Protein = 4 kcal/g, digestible carbs = 4 kcal/g, fiber = 2 kcal/g, fat = 9 kcal/g.
 */
export function checkEnergyCoherence(totals: MacroTotals, lang: Language): EnergyCoherenceCheck {
  const declaredCalories = Math.round(safePos(totals.calories));
  const digestibleCarbs = Math.max(0, safePos(totals.carbs) - safePos(totals.fiber));
  const expectedAtwaterCalories = Math.round(
    safePos(totals.protein) * 4 +
      digestibleCarbs * 4 +
      safePos(totals.fiber) * 2 +
      safePos(totals.fat) * 9
  );

  if (declaredCalories === 0 && expectedAtwaterCalories === 0) {
    return {
      declaredCalories: 0,
      expectedAtwaterCalories: 0,
      differencePercent: 0,
      isCoherent: true,
      note: '',
    };
  }

  const base = Math.max(declaredCalories, expectedAtwaterCalories, 1);
  const differencePercent = Math.round((Math.abs(declaredCalories - expectedAtwaterCalories) / base) * 100);
  const isCoherent = differencePercent <= 18;

  const note = isCoherent
    ? lang === 'en'
      ? `Energy matches macros (~${expectedAtwaterCalories} kcal by Atwater factors).`
      : `Coherencia energética verificada (~${expectedAtwaterCalories} kcal según factores de Atwater).`
    : lang === 'en'
      ? `Note: macros imply ~${expectedAtwaterCalories} kcal vs ${declaredCalories} kcal (${differencePercent}% gap — e.g. rounding or unlisted components).`
      : `Aviso: los macros suman ~${expectedAtwaterCalories} kcal frente a ${declaredCalories} kcal (${differencePercent}% de diferencia, p. ej. redondeos o ingredientes sin detallar).`;

  return {
    declaredCalories,
    expectedAtwaterCalories,
    differencePercent,
    isCoherent,
    note,
  };
}

/**
 * Grounds a raw AI-detected ingredient against the curated BEDCA/USDA reference
 * table whenever possible, then calculates exact macros from quantityGrams.
 */
export function groundAndCalculateIngredient(input: {
  id: string;
  name: string;
  matchedReferenceKey?: string;
  quantityGrams: number;
  minGrams?: number;
  maxGrams?: number;
  state?: FoodState;
  cookingCategory?: CookingCategory;
  status?: 'confirmed' | 'probable' | 'uncertain';
  confidence?: 'high' | 'medium' | 'low';
  confidenceReason?: string;
  visualNotes?: string;
  per100gEstimate: MacroTotals;
}): FoodItem {
  const refMatch = findReferenceFood(input.name, input.matchedReferenceKey);
  const effectiveState: FoodState = input.state ?? refMatch?.defaultState ?? 'cooked';
  const effectiveCategory: CookingCategory = input.cookingCategory ?? refMatch?.category ?? 'other';

  let per100g: MacroTotals;
  let nutritionSource: NutritionSource;

  // Use verified BEDCA/USDA reference only when state matches (or is non-converting).
  const stateMatches =
    !refMatch ||
    refMatch.defaultState === effectiveState ||
    !canToggleRawCooked(refMatch.category);

  if (refMatch && stateMatches) {
    per100g = { ...refMatch.per100g };
    nutritionSource = refMatch.source;
  } else if (refMatch && !stateMatches) {
    // Convert verified reference entry from defaultState to detected state cleanly
    const temp = recalculateIngredient(
      {
        id: input.id,
        name: input.name,
        quantityGrams: 100,
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        state: refMatch.defaultState,
        cookingCategory: refMatch.category,
        per100g: { ...refMatch.per100g },
        nutritionSource: refMatch.source,
      },
      100
    );
    const converted = convertFoodState(temp, effectiveState);
    per100g = converted.per100g ?? input.per100gEstimate;
    nutritionSource = refMatch.source;
  } else {
    per100g = {
      calories: Math.round(safePos(input.per100gEstimate.calories, 0, 950)),
      protein: round1(safePos(input.per100gEstimate.protein, 0, 100)),
      carbs: round1(safePos(input.per100gEstimate.carbs, 0, 100)),
      fat: round1(safePos(input.per100gEstimate.fat, 0, 100)),
      saturatedFat: round1(safePos(input.per100gEstimate.saturatedFat ?? 0, 0, 100)),
      fiber: round1(safePos(input.per100gEstimate.fiber, 0, 100)),
      sugar: round1(safePos(input.per100gEstimate.sugar, 0, 100)),
      sodiumMg: Math.round(safePos(input.per100gEstimate.sodiumMg, 0, 39000)),
    };
    nutritionSource = 'ai_estimate';
  }

  const grams = Math.max(1, Math.min(5000, Math.round(safePos(input.quantityGrams, 100, 5000))));
  const macros = computeMacrosFromPer100g(per100g, grams);

  return {
    id: input.id,
    name: input.name.trim().slice(0, 120) || 'Alimento',
    quantityGrams: grams,
    minGrams: input.minGrams ? Math.max(1, Math.round(safePos(input.minGrams, grams, 5000))) : undefined,
    maxGrams: input.maxGrams ? Math.max(grams, Math.round(safePos(input.maxGrams, grams, 5000))) : undefined,
    calories: macros.calories,
    protein: macros.protein,
    carbs: macros.carbs,
    fat: macros.fat,
    saturatedFat: macros.saturatedFat,
    fiber: macros.fiber,
    sugar: macros.sugar,
    sodiumMg: macros.sodiumMg,
    confidence: input.confidence ?? 'medium',
    confidenceReason: input.confidenceReason?.slice(0, 180) || undefined,
    status: input.status ?? 'probable',
    state: effectiveState,
    cookingCategory: effectiveCategory,
    nutritionSource,
    per100g,
    matchedReferenceKey: refMatch?.key,
    notes: input.visualNotes?.slice(0, 220) || undefined,
  };
}

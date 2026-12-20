import type { Language, MealType } from '../models/types';

export const DIET_OPTIONS: Array<{ id: string; es: string; en: string }> = [
  { id: 'balanced', es: 'Variada', en: 'Balanced' },
  { id: 'mediterranean', es: 'Mediterránea', en: 'Mediterranean' },
  { id: 'vegetarian', es: 'Vegetariana', en: 'Vegetarian' },
  { id: 'vegan', es: 'Vegana', en: 'Vegan' },
  { id: 'pescatarian', es: 'Pescetariana', en: 'Pescatarian' },
  { id: 'gluten_free', es: 'Sin gluten', en: 'Gluten-free' },
  { id: 'lactose_free', es: 'Sin lactosa', en: 'Lactose-free' },
  { id: 'plant_forward', es: 'Más vegetal', en: 'Plant-forward' },
];

export const ALLERGY_OPTIONS: Array<{ id: string; es: string; en: string }> = [
  { id: 'nuts', es: 'Frutos secos', en: 'Tree nuts' },
  { id: 'peanuts', es: 'Cacahuetes', en: 'Peanuts' },
  { id: 'dairy', es: 'Lácteos', en: 'Dairy' },
  { id: 'eggs', es: 'Huevos', en: 'Eggs' },
  { id: 'gluten', es: 'Gluten', en: 'Gluten' },
  { id: 'soy', es: 'Soja', en: 'Soy' },
  { id: 'shellfish', es: 'Marisco', en: 'Shellfish' },
  { id: 'fish', es: 'Pescado', en: 'Fish' },
  { id: 'sesame', es: 'Sésamo', en: 'Sesame' },
];

export function mealTypeLabel(type: MealType, lang: Language): string {
  const map: Record<MealType, { es: string; en: string }> = {
    breakfast: { es: 'Desayuno', en: 'Breakfast' },
    lunch: { es: 'Comida', en: 'Lunch' },
    dinner: { es: 'Cena', en: 'Dinner' },
    snack: { es: 'Tentempié', en: 'Snack' },
  };
  return map[type][lang];
}

export function confidenceLabel(level: string, lang: Language): string {
  const map: Record<string, { es: string; en: string }> = {
    high: { es: 'Confianza alta', en: 'High confidence' },
    medium: { es: 'Confianza media', en: 'Medium confidence' },
    low: { es: 'Revisar estimación', en: 'Please review' },
    manual: { es: 'Registro manual', en: 'Manual entry' },
  };
  return map[level]?.[lang] ?? map.medium[lang];
}

export function t(lang: Language) {
  const es = lang === 'es';
  return {
    appName: 'NUTRISCAN',
    nav: {
      home: es ? 'Inicio' : 'Home',
      diary: es ? 'Diario' : 'Diary',
      scan: es ? 'Escanear' : 'Scan',
      stats: es ? 'Estadísticas' : 'Stats',
      profile: es ? 'Perfil' : 'Profile',
    },
    greetings: {
      morning: es ? 'Buenos días' : 'Good morning',
      afternoon: es ? 'Buenas tardes' : 'Good afternoon',
      evening: es ? 'Buenas noches' : 'Good evening',
    },
    home: {
      today: es ? 'Hoy' : 'Today',
      estimatedEnergy: es ? 'Energía estimada del día' : 'Estimated daily energy',
      kcalUnit: 'kcal',
      approximateNote: es
        ? 'Estimaciones orientativas sin objetivos restrictivos.'
        : 'Approximate estimates with no restrictive targets.',
      protein: es ? 'Proteínas' : 'Protein',
      carbs: es ? 'Carbohidratos' : 'Carbs',
      fat: es ? 'Grasas' : 'Fat',
      fiber: es ? 'Fibra' : 'Fiber',
      water: es ? 'Agua' : 'Water',
      mealsToday: es ? 'Resumen de comidas' : 'Meals summary',
      recentMeals: es ? 'Últimas comidas registradas' : 'Recently logged meals',
      scanMeal: es ? 'Escanear comida' : 'Scan meal',
      addManual: es ? 'Añadir manual' : 'Add manually',
      assistant: es ? 'Asistente' : 'Assistant',
      emptyTitle: es ? 'Tu día empieza aquí' : 'Your day starts here',
      emptyBody: es
        ? 'Fotografía tu plato o añade una comida manualmente para ver tu resumen nutricional real.'
        : 'Snap a photo of your plate or log a meal manually to see your real nutritional summary.',
      noMealYet: es ? 'Sin registrar' : 'Not logged',
      addGlass: es ? '+ 1 vaso' : '+ 1 glass',
      hydrationRef: es ? 'Referencia orientativa' : 'Optional reference',
      openHydration: es ? 'Ver hidratación' : 'Open hydration',
    },
    common: {
      save: es ? 'Guardar' : 'Save',
      cancel: es ? 'Cancelar' : 'Cancel',
      delete: es ? 'Eliminar' : 'Delete',
      edit: es ? 'Editar' : 'Edit',
      back: es ? 'Atrás' : 'Back',
      next: es ? 'Continuar' : 'Continue',
      skip: es ? 'Omitir' : 'Skip',
      retry: es ? 'Reintentar' : 'Retry',
      close: es ? 'Cerrar' : 'Close',
      confirm: es ? 'Confirmar' : 'Confirm',
      loading: es ? 'Cargando...' : 'Loading...',
      offlineBanner: es
        ? 'Sin conexión — tus cambios se guardan en el dispositivo y se sincronizarán al volver.'
        : 'Offline — changes are saved locally and will sync when you reconnect.',
      syncPending: es ? 'cambios pendientes de sincronizar' : 'changes pending sync',
    },
  };
}

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  CustomFood,
  HydrationEntry,
  MealRecord,
  PendingSyncOp,
  UserProfile,
} from '../models/types';
import { db, handleFirestoreError, OperationType } from './firebase';

const LS_KEY = 'nutriscan_state_v1';

export interface LocalSnapshot {
  profile: UserProfile;
  meals: MealRecord[];
  hydration: HydrationEntry[];
  foods: CustomFood[];
  pendingSync: PendingSyncOp[];
}

export function defaultProfile(ownerId = 'local'): UserProfile {
  return {
    ownerId,
    displayName: '',
    language: 'es',
    theme: 'light',
    unitSystem: 'metric',
    waterReferenceMl: 2000,
    notificationsEnabled: false,
    onboardingCompleted: false,
    dietaryPreferences: [],
    allergies: [],
    updatedAtMs: Date.now(),
  };
}

export function readLocalSnapshot(): LocalSnapshot {
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) {
      return {
        profile: defaultProfile(),
        meals: [],
        hydration: [],
        foods: [],
        pendingSync: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
    return {
      profile: { ...defaultProfile(), ...(parsed.profile ?? {}) },
      meals: Array.isArray(parsed.meals) ? parsed.meals : [],
      hydration: Array.isArray(parsed.hydration) ? parsed.hydration : [],
      foods: Array.isArray(parsed.foods) ? parsed.foods : [],
      pendingSync: Array.isArray(parsed.pendingSync) ? parsed.pendingSync : [],
    };
  } catch {
    return {
      profile: defaultProfile(),
      meals: [],
      hydration: [],
      foods: [],
      pendingSync: [],
    };
  }
}

export function writeLocalSnapshot(snapshot: LocalSnapshot): void {
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
  } catch (err) {
    console.warn('Local storage write failed:', err);
  }
}

export function clearLocalSnapshot(): void {
  try {
    window.localStorage.removeItem(LS_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

function sanitizeProfilePayload(uid: string, profile: UserProfile, isCreate: boolean) {
  const base = {
    ownerId: uid,
    displayName: (profile.displayName || '').slice(0, 80),
    language: profile.language === 'en' ? 'en' : 'es',
    theme:
      profile.theme === 'dark' || profile.theme === 'system' ? profile.theme : 'light',
    unitSystem: profile.unitSystem === 'imperial' ? 'imperial' : 'metric',
    waterReferenceMl: Math.min(10000, Math.max(0, Math.round(profile.waterReferenceMl || 2000))),
    notificationsEnabled: Boolean(profile.notificationsEnabled),
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    dietaryPreferences: (profile.dietaryPreferences || []).slice(0, 12).map((s) => String(s).slice(0, 80)),
    allergies: (profile.allergies || []).slice(0, 12).map((s) => String(s).slice(0, 80)),
    updatedAtMs: profile.updatedAtMs || Date.now(),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

function sanitizeMealPayload(uid: string, meal: MealRecord, isCreate: boolean) {
  const base = {
    ownerId: uid,
    title: (meal.title || 'Comida').slice(0, 140),
    dateKey: /^\d{4}-\d{2}-\d{2}$/.test(meal.dateKey) ? meal.dateKey : new Date().toISOString().slice(0, 10),
    mealType: meal.mealType,
    source: meal.source,
    calories: Math.min(15000, Math.max(0, Math.round(meal.calories || 0))),
    protein: Math.min(1000, Math.max(0, Number(meal.protein || 0))),
    carbs: Math.min(2000, Math.max(0, Number(meal.carbs || 0))),
    fat: Math.min(1000, Math.max(0, Number(meal.fat || 0))),
    fiber: Math.min(500, Math.max(0, Number(meal.fiber || 0))),
    sugar: Math.min(1000, Math.max(0, Number(meal.sugar || 0))),
    sodiumMg: Math.min(25000, Math.max(0, Math.round(meal.sodiumMg || 0))),
    confidence: meal.confidence,
    notes: (meal.notes || '').slice(0, 600),
    items: (meal.items || []).slice(0, 30).map((it) => ({
      id: String(it.id).slice(0, 80),
      name: String(it.name).slice(0, 120),
      quantityGrams: Math.max(0, Math.round(Number(it.quantityGrams) || 0)),
      calories: Math.max(0, Math.round(Number(it.calories) || 0)),
      protein: Math.max(0, Number(it.protein) || 0),
      carbs: Math.max(0, Number(it.carbs) || 0),
      fat: Math.max(0, Number(it.fat) || 0),
      saturatedFat: Math.max(0, Number(it.saturatedFat) || 0),
      fiber: Math.max(0, Number(it.fiber) || 0),
      sugar: Math.max(0, Number(it.sugar) || 0),
      sodiumMg: Math.max(0, Math.round(Number(it.sodiumMg) || 0)),
      confidence: it.confidence || 'manual',
      state: it.state || 'cooked',
      nutritionSource: it.nutritionSource || 'ai_estimate',
    })),
    updatedAtMs: meal.updatedAtMs || Date.now(),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

function sanitizeHydrationPayload(uid: string, entry: HydrationEntry, isCreate: boolean) {
  const base = {
    ownerId: uid,
    dateKey: /^\d{4}-\d{2}-\d{2}$/.test(entry.dateKey) ? entry.dateKey : new Date().toISOString().slice(0, 10),
    amountMl: Math.min(5000, Math.max(1, Math.round(entry.amountMl || 250))),
    label: (entry.label || 'Agua').slice(0, 60),
    loggedAtMs: entry.loggedAtMs || Date.now(),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

function sanitizeCustomFoodPayload(uid: string, food: CustomFood, isCreate: boolean) {
  const base = {
    ownerId: uid,
    name: (food.name || 'Alimento').slice(0, 120),
    brand: (food.brand || '').slice(0, 80),
    kind: food.kind === 'recipe' ? 'recipe' : 'food',
    servingGrams: Math.min(5000, Math.max(1, Math.round(food.servingGrams || 100))),
    calories: Math.min(10000, Math.max(0, Math.round(food.calories || 0))),
    protein: Math.min(1000, Math.max(0, Number(food.protein || 0))),
    carbs: Math.min(1000, Math.max(0, Number(food.carbs || 0))),
    fat: Math.min(1000, Math.max(0, Number(food.fat || 0))),
    fiber: Math.min(500, Math.max(0, Number(food.fiber || 0))),
    sugar: Math.min(1000, Math.max(0, Number(food.sugar || 0))),
    sodiumMg: Math.min(25000, Math.max(0, Math.round(food.sodiumMg || 0))),
    ingredients: (food.ingredients || []).slice(0, 30).map((it) => ({
      id: String(it.id).slice(0, 80),
      name: String(it.name).slice(0, 120),
      quantityGrams: Math.max(0, Math.round(Number(it.quantityGrams) || 0)),
      calories: Math.max(0, Math.round(Number(it.calories) || 0)),
      protein: Math.max(0, Number(it.protein) || 0),
      carbs: Math.max(0, Number(it.carbs) || 0),
      fat: Math.max(0, Number(it.fat) || 0),
      fiber: Math.max(0, Number(it.fiber) || 0),
    })),
    updatedAtMs: food.updatedAtMs || Date.now(),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

export async function remoteUpsertProfile(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    await setDoc(ref, sanitizeProfilePayload(uid, profile, !snap.exists()), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function remoteUpsertMeal(uid: string, meal: MealRecord): Promise<void> {
  const path = `users/${uid}/meals/${meal.id}`;
  try {
    const ref = doc(db, 'users', uid, 'meals', meal.id);
    const snap = await getDoc(ref);
    await setDoc(ref, sanitizeMealPayload(uid, meal, !snap.exists()), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function remoteDeleteMeal(uid: string, mealId: string): Promise<void> {
  const path = `users/${uid}/meals/${mealId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'meals', mealId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function remoteUpsertHydration(uid: string, entry: HydrationEntry): Promise<void> {
  const path = `users/${uid}/hydration/${entry.id}`;
  try {
    const ref = doc(db, 'users', uid, 'hydration', entry.id);
    const snap = await getDoc(ref);
    await setDoc(ref, sanitizeHydrationPayload(uid, entry, !snap.exists()), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function remoteDeleteHydration(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/hydration/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'hydration', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function remoteUpsertCustomFood(uid: string, food: CustomFood): Promise<void> {
  const path = `users/${uid}/foods/${food.id}`;
  try {
    const ref = doc(db, 'users', uid, 'foods', food.id);
    const snap = await getDoc(ref);
    await setDoc(ref, sanitizeCustomFoodPayload(uid, food, !snap.exists()), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function remoteDeleteCustomFood(uid: string, foodId: string): Promise<void> {
  const path = `users/${uid}/foods/${foodId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'foods', foodId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAllRemoteData(uid: string): Promise<{
  profile: UserProfile | null;
  meals: MealRecord[];
  hydration: HydrationEntry[];
  foods: CustomFood[];
}> {
  let profile: UserProfile | null = null;
  try {
    const profSnap = await getDoc(doc(db, 'users', uid));
    if (profSnap.exists()) {
      const d = profSnap.data();
      profile = {
        ownerId: uid,
        displayName: String(d.displayName ?? ''),
        language: d.language === 'en' ? 'en' : 'es',
        theme: d.theme === 'dark' || d.theme === 'system' ? d.theme : 'light',
        unitSystem: d.unitSystem === 'imperial' ? 'imperial' : 'metric',
        waterReferenceMl: Number(d.waterReferenceMl ?? 2000),
        notificationsEnabled: Boolean(d.notificationsEnabled),
        onboardingCompleted: Boolean(d.onboardingCompleted),
        dietaryPreferences: Array.isArray(d.dietaryPreferences) ? d.dietaryPreferences : [],
        allergies: Array.isArray(d.allergies) ? d.allergies : [],
        updatedAtMs: Number(d.updatedAtMs ?? Date.now()),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  let meals: MealRecord[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'meals'),
      where('ownerId', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    meals = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: uid,
        title: String(d.title ?? 'Comida'),
        dateKey: String(d.dateKey ?? ''),
        mealType: d.mealType ?? 'lunch',
        source: d.source ?? 'manual',
        calories: Number(d.calories ?? 0),
        protein: Number(d.protein ?? 0),
        carbs: Number(d.carbs ?? 0),
        fat: Number(d.fat ?? 0),
        fiber: Number(d.fiber ?? 0),
        sugar: Number(d.sugar ?? 0),
        sodiumMg: Number(d.sodiumMg ?? 0),
        confidence: d.confidence ?? 'manual',
        notes: String(d.notes ?? ''),
        items: Array.isArray(d.items) ? d.items : [],
        updatedAtMs: Number(d.updatedAtMs ?? 0),
        synced: true,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/meals`);
  }

  let hydration: HydrationEntry[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'hydration'),
      where('ownerId', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    hydration = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: uid,
        dateKey: String(d.dateKey ?? ''),
        amountMl: Number(d.amountMl ?? 250),
        label: String(d.label ?? 'Agua'),
        loggedAtMs: Number(d.loggedAtMs ?? 0),
        synced: true,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/hydration`);
  }

  let foods: CustomFood[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'foods'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    foods = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: uid,
        name: String(d.name ?? ''),
        brand: String(d.brand ?? ''),
        kind: d.kind === 'recipe' ? 'recipe' : 'food',
        servingGrams: Number(d.servingGrams ?? 100),
        calories: Number(d.calories ?? 0),
        protein: Number(d.protein ?? 0),
        carbs: Number(d.carbs ?? 0),
        fat: Number(d.fat ?? 0),
        fiber: Number(d.fiber ?? 0),
        sugar: Number(d.sugar ?? 0),
        sodiumMg: Number(d.sodiumMg ?? 0),
        ingredients: Array.isArray(d.ingredients) ? d.ingredients : [],
        updatedAtMs: Number(d.updatedAtMs ?? 0),
        synced: true,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/foods`);
  }

  return { profile, meals, hydration, foods };
}

export async function remoteDeleteAllUserData(uid: string): Promise<void> {
  const subcollections = ['meals', 'hydration', 'foods'] as const;
  for (const sub of subcollections) {
    try {
      const q = query(
        collection(db, 'users', uid, sub),
        where('ownerId', '==', uid),
        limit(300)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/${sub}`);
    }
  }
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

export function mergeByUpdatedAt<T extends { id: string; updatedAtMs: number }>(
  localItems: T[],
  remoteItems: T[],
  pendingDeleteIds: Set<string>
): T[] {
  const map = new Map<string, T>();
  for (const item of remoteItems) {
    if (!pendingDeleteIds.has(item.id)) {
      map.set(item.id, item);
    }
  }
  for (const item of localItems) {
    if (pendingDeleteIds.has(item.id)) continue;
    const existing = map.get(item.id);
    if (!existing || item.updatedAtMs >= existing.updatedAtMs) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

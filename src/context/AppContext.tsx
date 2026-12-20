import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import type {
  AppTab,
  CustomFood,
  HydrationEntry,
  MealRecord,
  PendingSyncOp,
  SubView,
  UserProfile,
} from '../models/types';
import { auth, googleProvider, testConnection } from '../services/firebase';
import {
  clearLocalSnapshot,
  defaultProfile,
  fetchAllRemoteData,
  mergeByUpdatedAt,
  readLocalSnapshot,
  remoteDeleteAllUserData,
  remoteDeleteCustomFood,
  remoteDeleteHydration,
  remoteDeleteMeal,
  remoteUpsertCustomFood,
  remoteUpsertHydration,
  remoteUpsertMeal,
  remoteUpsertProfile,
  writeLocalSnapshot,
} from '../services/repository';
import { toDateKey } from '../utils/date';
import { exportAsCSV, generateId } from '../utils/nutrition';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface AppContextValue {
  user: User | null;
  authReady: boolean;
  isSyncing: boolean;
  syncError: string | null;
  pendingCount: number;
  isOnline: boolean;

  profile: UserProfile;
  meals: MealRecord[];
  hydration: HydrationEntry[];
  foods: CustomFood[];

  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  subView: SubView;
  setSubView: (view: SubView) => void;

  editingMeal: MealRecord | null;
  setEditingMeal: (meal: MealRecord | null) => void;

  toast: { message: string; tone: 'default' | 'error' | 'success' } | null;
  showToast: (message: string, tone?: 'default' | 'error' | 'success') => void;

  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  saveMeal: (meal: Omit<MealRecord, 'ownerId' | 'updatedAtMs' | 'id'> & { id?: string }) => Promise<MealRecord>;
  deleteMeal: (mealId: string) => Promise<void>;
  addHydration: (amountMl: number, label: string, dateKey?: string) => Promise<HydrationEntry>;
  deleteHydration: (entryId: string) => Promise<void>;
  saveCustomFood: (food: Omit<CustomFood, 'ownerId' | 'updatedAtMs' | 'id'> & { id?: string }) => Promise<CustomFood>;
  deleteCustomFood: (foodId: string) => Promise<void>;

  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  syncNow: () => Promise<void>;
  exportDataJSON: () => void;
  exportMealsCSV: () => void;
  deleteAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => readLocalSnapshot(), []);
  const isOnline = useOnlineStatus();

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile>(initial.profile);
  const [meals, setMeals] = useState<MealRecord[]>(initial.meals);
  const [hydration, setHydration] = useState<HydrationEntry[]>(initial.hydration);
  const [foods, setFoods] = useState<CustomFood[]>(initial.foods);
  const [pendingSync, setPendingSync] = useState<PendingSyncOp[]>(initial.pendingSync);

  const [selectedDate, setSelectedDate] = useState<string>(toDateKey());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [subView, setSubView] = useState<SubView>(null);
  const [editingMeal, setEditingMeal] = useState<MealRecord | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'default' | 'error' | 'success' } | null>(null);

  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback(
    (message: string, tone: 'default' | 'error' | 'success' = 'default') => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      setToast({ message, tone });
      toastTimer.current = window.setTimeout(() => setToast(null), 3200);
    },
    []
  );

  // Refs for latest state inside sync callbacks
  const stateRef = useRef({ profile, meals, hydration, foods, pendingSync, user });
  stateRef.current = { profile, meals, hydration, foods, pendingSync, user };

  // Persist locally immediately on every state change
  useEffect(() => {
    writeLocalSnapshot({ profile, meals, hydration, foods, pendingSync });
  }, [profile, meals, hydration, foods, pendingSync]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]:not([media])');
      if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#0D0D0F' : '#F7F7F5');
      }
    };

    if (profile.theme === 'system') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      apply(mql.matches);
      const handler = (e: MediaQueryListEvent) => apply(e.matches);
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    }
    apply(profile.theme === 'dark');
  }, [profile.theme]);

  // Update HTML lang attribute
  useEffect(() => {
    document.documentElement.lang = profile.language;
  }, [profile.language]);

  // Initial Firestore connectivity probe
  useEffect(() => {
    void testConnection();
  }, []);

  const queueOp = useCallback((op: Omit<PendingSyncOp, 'id' | 'queuedAtMs'>) => {
    setPendingSync((prev) => {
      const filtered = prev.filter(
        (existing) => !(existing.entity === op.entity && existing.recordId === op.recordId)
      );
      return [...filtered, { ...op, id: generateId('sync'), queuedAtMs: Date.now() }];
    });
  }, []);

  const flushAndPull = useCallback(async (uid: string) => {
    if (!navigator.onLine) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const snapshot = stateRef.current;
      const pendingDeleteMealIds = new Set<string>();
      const pendingDeleteHydrationIds = new Set<string>();
      const pendingDeleteFoodIds = new Set<string>();

      const remainingOps: PendingSyncOp[] = [];
      for (const op of snapshot.pendingSync) {
        try {
          if (op.entity === 'profile') {
            await remoteUpsertProfile(uid, snapshot.profile);
          } else if (op.entity === 'meal') {
            if (op.action === 'delete') {
              pendingDeleteMealIds.add(op.recordId);
              await remoteDeleteMeal(uid, op.recordId);
            } else {
              const found = snapshot.meals.find((m) => m.id === op.recordId);
              if (found) await remoteUpsertMeal(uid, found);
            }
          } else if (op.entity === 'hydration') {
            if (op.action === 'delete') {
              pendingDeleteHydrationIds.add(op.recordId);
              await remoteDeleteHydration(uid, op.recordId);
            } else {
              const found = snapshot.hydration.find((h) => h.id === op.recordId);
              if (found) await remoteUpsertHydration(uid, found);
            }
          } else if (op.entity === 'food') {
            if (op.action === 'delete') {
              pendingDeleteFoodIds.add(op.recordId);
              await remoteDeleteCustomFood(uid, op.recordId);
            } else {
              const found = snapshot.foods.find((f) => f.id === op.recordId);
              if (found) await remoteUpsertCustomFood(uid, found);
            }
          }
        } catch (opErr) {
          remainingOps.push(op);
          console.warn('Queued sync op deferred:', opErr);
        }
      }

      const remote = await fetchAllRemoteData(uid);

      // Merge profile (prefer newer updatedAtMs)
      if (remote.profile) {
        setProfile((prev) => {
          const pick =
            remote.profile!.updatedAtMs > prev.updatedAtMs
              ? { ...remote.profile!, photoDataUrl: prev.photoDataUrl }
              : { ...prev, ownerId: uid };
          return pick;
        });
      } else {
        await remoteUpsertProfile(uid, { ...snapshot.profile, ownerId: uid });
      }

      // Merge meals, hydration, and custom foods
      const mergedMeals = mergeByUpdatedAt(snapshot.meals, remote.meals, pendingDeleteMealIds);
      const mergedHydration = mergeByUpdatedAt(
        snapshot.hydration.map((h) => ({ ...h, updatedAtMs: h.loggedAtMs })),
        remote.hydration.map((h) => ({ ...h, updatedAtMs: h.loggedAtMs })),
        pendingDeleteHydrationIds
      ).map(({ updatedAtMs: _ignore, ...rest }) => rest);
      const mergedFoods = mergeByUpdatedAt(snapshot.foods, remote.foods, pendingDeleteFoodIds);

      setMeals(mergedMeals.map((m) => ({ ...m, ownerId: uid, synced: true })));
      setHydration(
        mergedHydration
          .sort((a, b) => b.loggedAtMs - a.loggedAtMs)
          .map((h) => ({ ...h, ownerId: uid, synced: true }))
      );
      setFoods(mergedFoods.map((f) => ({ ...f, ownerId: uid, synced: true })));
      setPendingSync(remainingOps);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sync error');
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void flushAndPull(firebaseUser.uid);
      }
    });
    return unsub;
  }, [flushAndPull]);

  // Auto-flush queued sync ops when back online
  useEffect(() => {
    if (isOnline && user && pendingSync.length > 0) {
      void flushAndPull(user.uid);
    }
  }, [isOnline, user, pendingSync.length, flushAndPull]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const next: UserProfile = {
        ...stateRef.current.profile,
        ...patch,
        updatedAtMs: Date.now(),
        ownerId: stateRef.current.user?.uid ?? stateRef.current.profile.ownerId ?? 'local',
      };
      setProfile(next);

      const uid = stateRef.current.user?.uid;
      if (uid) {
        if (navigator.onLine) {
          try {
            await remoteUpsertProfile(uid, next);
          } catch {
            queueOp({ entity: 'profile', action: 'upsert', recordId: uid });
          }
        } else {
          queueOp({ entity: 'profile', action: 'upsert', recordId: uid });
        }
      }
    },
    [queueOp]
  );

  const saveMeal = useCallback(
    async (input: Omit<MealRecord, 'ownerId' | 'updatedAtMs' | 'id'> & { id?: string }) => {
      const uid = stateRef.current.user?.uid;
      const now = Date.now();
      const record: MealRecord = {
        ...input,
        id: input.id || generateId('meal'),
        ownerId: uid ?? 'local',
        updatedAtMs: now,
        synced: !uid,
      };

      setMeals((prev) => {
        const exists = prev.some((m) => m.id === record.id);
        const updated = exists
          ? prev.map((m) => (m.id === record.id ? record : m))
          : [record, ...prev];
        return updated.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      });

      if (uid) {
        if (navigator.onLine) {
          try {
            await remoteUpsertMeal(uid, record);
            setMeals((prev) =>
              prev.map((m) => (m.id === record.id ? { ...m, synced: true } : m))
            );
          } catch {
            queueOp({ entity: 'meal', action: 'upsert', recordId: record.id });
          }
        } else {
          queueOp({ entity: 'meal', action: 'upsert', recordId: record.id });
        }
      }
      return record;
    },
    [queueOp]
  );

  const deleteMeal = useCallback(
    async (mealId: string) => {
      setMeals((prev) => prev.filter((m) => m.id !== mealId));
      const uid = stateRef.current.user?.uid;
      if (uid) {
        if (navigator.onLine) {
          try {
            await remoteDeleteMeal(uid, mealId);
          } catch {
            queueOp({ entity: 'meal', action: 'delete', recordId: mealId });
          }
        } else {
          queueOp({ entity: 'meal', action: 'delete', recordId: mealId });
        }
      }
    },
    [queueOp]
  );

  const addHydration = useCallback(
    async (amountMl: number, label: string, dateKey?: string) => {
      const uid = stateRef.current.user?.uid;
      const entry: HydrationEntry = {
        id: generateId('water'),
        ownerId: uid ?? 'local',
        dateKey: dateKey || selectedDate,
        amountMl: Math.min(5000, Math.max(1, Math.round(amountMl))),
        label: label.slice(0, 60),
        loggedAtMs: Date.now(),
        synced: !uid,
      };
      setHydration((prev) => [entry, ...prev]);

      if (uid) {
        if (navigator.onLine) {
          try {
            await remoteUpsertHydration(uid, entry);
            setHydration((prev) =>
              prev.map((h) => (h.id === entry.id ? { ...h, synced: true } : h))
            );
          } catch {
            queueOp({ entity: 'hydration', action: 'upsert', recordId: entry.id });
          }
        } else {
          queueOp({ entity: 'hydration', action: 'upsert', recordId: entry.id });
        }
      }
      return entry;
    },
    [selectedDate, queueOp]
  );

  const deleteHydration = useCallback(
    async (entryId: string) => {
      setHydration((prev) => prev.filter((h) => h.id !== entryId));
      const uid = stateRef.current.user?.uid;
      if (uid) {
        if (navigator.onLine) {
          try {
            await remoteDeleteHydration(uid, entryId);
          } catch {
            queueOp({ entity: 'hydration', action: 'delete', recordId: entryId });
          }
        } else {
          queueOp({ entity: 'hydration', action: 'delete', recordId: entryId });
        }
      }
    },
    [queueOp]
  );

  const saveCustomFood = useCallback(
    async (input: Omit<CustomFood, 'ownerId' | 'updatedAtMs' | 'id'> & { id?: string }) => {
      const uid = stateRef.current.user?.uid;
      const record: CustomFood = {
        ...input,
        id: input.id || generateId('food'),
        ownerId: uid ?? 'local',
        updatedAtMs: Date.now(),
        synced: !uid,
      };
      setFoods((prev) => {
        const exists = prev.some((f) => f.id === record.id);
        return exists
          ? prev.map((f) => (f.id === record.id ? record : f))
          : [record, ...prev];
      });
      if (uid) {
        if (navigator.onLine) {
          try {
            await remoteUpsertCustomFood(uid, record);
            setFoods((prev) =>
              prev.map((f) => (f.id === record.id ? { ...f, synced: true } : f))
            );
          } catch {
            queueOp({ entity: 'food', action: 'upsert', recordId: record.id });
          }
        } else {
          queueOp({ entity: 'food', action: 'upsert', recordId: record.id });
        }
      }
      return record;
    },
    [queueOp]
  );

  const deleteCustomFood = useCallback(
    async (foodId: string) => {
      setFoods((prev) => prev.filter((f) => f.id !== foodId));
      const uid = stateRef.current.user?.uid;
      if (uid) {
        if (navigator.onLine) {
          try {
            await remoteDeleteCustomFood(uid, foodId);
          } catch {
            queueOp({ entity: 'food', action: 'delete', recordId: foodId });
          }
        } else {
          queueOp({ entity: 'food', action: 'delete', recordId: foodId });
        }
      }
    },
    [queueOp]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.displayName && !stateRef.current.profile.displayName) {
        await updateProfile({ displayName: cred.user.displayName.split(' ')[0] });
      }
      showToast(
        stateRef.current.profile.language === 'en'
          ? 'Signed in and syncing'
          : 'Sesión iniciada y sincronizando',
        'success'
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        showToast(
          stateRef.current.profile.language === 'en'
            ? 'Could not sign in with Google'
            : 'No se pudo iniciar sesión con Google',
          'error'
        );
      }
      return false;
    }
  }, [showToast, updateProfile]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    showToast(
      stateRef.current.profile.language === 'en' ? 'Signed out' : 'Sesión cerrada',
      'default'
    );
  }, [showToast]);

  const syncNow = useCallback(async () => {
    if (stateRef.current.user) {
      await flushAndPull(stateRef.current.user.uid);
      showToast(
        stateRef.current.profile.language === 'en' ? 'Sync complete' : 'Sincronización completada',
        'success'
      );
    }
  }, [flushAndPull, showToast]);

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportDataJSON = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'NUTRISCAN',
      profile: {
        displayName: profile.displayName,
        language: profile.language,
        unitSystem: profile.unitSystem,
        waterReferenceMl: profile.waterReferenceMl,
        dietaryPreferences: profile.dietaryPreferences,
        allergies: profile.allergies,
      },
      meals,
      hydration,
      customFoods: foods,
    };
    downloadBlob(
      JSON.stringify(payload, null, 2),
      `nutriscan-export-${toDateKey()}.json`,
      'application/json'
    );
    showToast(
      profile.language === 'en' ? 'JSON exported' : 'Datos exportados en JSON',
      'success'
    );
  }, [profile, meals, hydration, foods, showToast]);

  const exportMealsCSV = useCallback(() => {
    const rows = meals.map((m) => ({
      date: m.dateKey,
      mealType: m.mealType,
      title: m.title,
      source: m.source,
      calories_kcal: m.calories,
      protein_g: m.protein,
      carbs_g: m.carbs,
      fat_g: m.fat,
      fiber_g: m.fiber,
      sugar_g: m.sugar,
      sodium_mg: m.sodiumMg,
      confidence: m.confidence,
    }));
    const csv = exportAsCSV(rows);
    downloadBlob(csv || 'date,mealType,title\n', `nutriscan-meals-${toDateKey()}.csv`, 'text/csv;charset=utf-8');
    showToast(
      profile.language === 'en' ? 'CSV exported' : 'Comidas exportadas en CSV',
      'success'
    );
  }, [meals, profile.language, showToast]);

  const deleteAllData = useCallback(async () => {
    const currentUser = stateRef.current.user;
    if (currentUser && navigator.onLine) {
      await remoteDeleteAllUserData(currentUser.uid);
      try {
        await deleteUser(currentUser);
      } catch {
        // Requires recent login; sign out cleanly after wiping Firestore docs
        await signOut(auth);
      }
    }
    clearLocalSnapshot();
    setProfile(defaultProfile('local'));
    setMeals([]);
    setHydration([]);
    setFoods([]);
    setPendingSync([]);
    setActiveTab('home');
    setSubView(null);
    showToast(
      profile.language === 'en' ? 'All data deleted' : 'Todos los datos han sido eliminados',
      'success'
    );
  }, [profile.language, showToast]);

  const value: AppContextValue = {
    user,
    authReady,
    isSyncing,
    syncError,
    pendingCount: pendingSync.length,
    isOnline,
    profile,
    meals,
    hydration,
    foods,
    selectedDate,
    setSelectedDate,
    activeTab,
    setActiveTab,
    subView,
    setSubView,
    editingMeal,
    setEditingMeal,
    toast,
    showToast,
    updateProfile,
    saveMeal,
    deleteMeal,
    addHydration,
    deleteHydration,
    saveCustomFood,
    deleteCustomFood,
    signInWithGoogle,
    signOutUser,
    syncNow,
    exportDataJSON,
    exportMealsCSV,
    deleteAllData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

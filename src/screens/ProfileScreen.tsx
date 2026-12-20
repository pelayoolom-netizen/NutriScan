import React, { useRef, useState } from 'react';
import {
  Camera,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import type { Language, ThemeMode, UnitSystem } from '../models/types';
import { ALLERGY_OPTIONS, DIET_OPTIONS } from '../utils/i18n';
import { optimizeImageToBase64 } from '../utils/nutrition';

export const ProfileScreen: React.FC = () => {
  const {
    user,
    profile,
    isSyncing,
    pendingCount,
    updateProfile,
    signInWithGoogle,
    signOutUser,
    syncNow,
    exportDataJSON,
    exportMealsCSV,
    deleteAllData,
    showToast,
  } = useApp();

  const isEn = profile.language === 'en';
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [waterDraft, setWaterDraft] = useState(String(profile.waterReferenceMl || 2000));
  const [confirmWipe, setConfirmWipe] = useState(false);

  const togglePref = (key: 'dietaryPreferences' | 'allergies', id: string) => {
    const current = profile[key];
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    void updateProfile({ [key]: next });
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const opt = await optimizeImageToBase64(file, 256, 0.8);
      await updateProfile({ photoDataUrl: opt.dataUrl });
      showToast(isEn ? 'Profile photo updated locally' : 'Foto actualizada en este dispositivo', 'success');
    } catch {
      showToast(isEn ? 'Could not update photo' : 'No se pudo cargar la foto', 'error');
    }
  };

  return (
    <div className="space-y-5 pb-28 lg:pb-10">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarChange}
        className="hidden"
      />

      <header>
        <h1 className="font-display text-2xl font-bold">
          {isEn ? 'Profile & Settings' : 'Perfil y configuración'}
        </h1>
        <p className="text-xs sm:text-sm text-[#8A8A94] dark:text-[#71717A]">
          {isEn
            ? 'Manage preferences, appearance, sync, and privacy.'
            : 'Gestiona preferencias, tema, sincronización y privacidad.'}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column */}
        <div className="lg:col-span-6 space-y-4">
          {/* Identity & Avatar */}
          <section className="surface-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => avatarInputRef.current?.click()}
                aria-label={isEn ? 'Change profile photo' : 'Cambiar foto de perfil'}
                className="relative w-16 h-16 rounded-full bg-[#EFEEEA] dark:bg-[#222228] overflow-hidden flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                {profile.photoDataUrl || user?.photoURL ? (
                  <img
                    src={profile.photoDataUrl || user?.photoURL || ''}
                    alt={profile.displayName || 'Avatar'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <UserIcon className="w-7 h-7 text-[#8A8A94]" />
                )}
                <span className="absolute bottom-0 inset-x-0 h-5 bg-black/45 flex items-center justify-center text-white">
                  <Camera className="w-3 h-3" />
                </span>
              </button>

              <div className="flex-1 min-w-0">
                <label className="text-xs font-medium text-[#8A8A94]">
                  {isEn ? 'Display name' : 'Nombre'}
                </label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={() => {
                      if (nameDraft.trim() !== profile.displayName) {
                        void updateProfile({ displayName: nameDraft.trim() });
                      }
                    }}
                    placeholder={isEn ? 'Your name' : 'Tu nombre'}
                    maxLength={80}
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm font-medium focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Cloud Account */}
            <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.07] space-y-2.5">
              {user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{user.email}</p>
                    <p className="text-xs text-[#8A8A94]">
                      {pendingCount > 0
                        ? `${pendingCount} ${isEn ? 'changes queued' : 'cambios pendientes'}`
                        : isEn
                          ? 'Cloud sync active'
                          : 'Sincronización en la nube activa'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => void syncNow()}
                      disabled={isSyncing}
                      aria-label="Sync"
                      className="w-10 h-10 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center"
                    >
                      <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      onClick={() => void signOutUser()}
                      aria-label={isEn ? 'Sign out' : 'Cerrar sesión'}
                      className="w-10 h-10 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center text-[#D95E50]"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-[#8A8A94]">
                    {isEn
                      ? 'Using local device storage. Sign in with Google for private cross-device sync.'
                      : 'Usando modo local en este dispositivo. Inicia sesión con Google para sincronizar entre dispositivos.'}
                  </p>
                  <button
                    onClick={() => void signInWithGoogle()}
                    className="w-full h-11 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold"
                  >
                    {isEn ? 'Sign in with Google' : 'Iniciar sesión con Google'}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Appearance, Language, Units */}
          <section className="surface-card rounded-3xl p-5 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Theme' : 'Apariencia'}
              </p>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
                {(
                  [
                    { id: 'light', label: isEn ? 'Light' : 'Claro', icon: Sun },
                    { id: 'dark', label: isEn ? 'Dark' : 'Oscuro', icon: Moon },
                    { id: 'system', label: isEn ? 'Auto' : 'Sistema', icon: Shield },
                  ] as Array<{ id: ThemeMode; label: string; icon: React.ElementType }>
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => void updateProfile({ theme: item.id })}
                      className={`min-h-[38px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        profile.theme === item.id
                          ? 'bg-white dark:bg-[#17171B] shadow-sm'
                          : 'text-[#5E5E66] dark:text-[#A1A1AA]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn ? 'Language' : 'Idioma'}
                </p>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
                  {(['es', 'en'] as Language[]).map((lng) => (
                    <button
                      key={lng}
                      onClick={() => void updateProfile({ language: lng })}
                      className={`min-h-[36px] rounded-xl text-xs font-semibold uppercase ${
                        profile.language === lng
                          ? 'bg-white dark:bg-[#17171B] shadow-sm'
                          : 'text-[#5E5E66] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {lng}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn ? 'Units' : 'Unidades'}
                </p>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
                  {(
                    [
                      { id: 'metric', label: 'g / ml' },
                      { id: 'imperial', label: 'oz' },
                    ] as Array<{ id: UnitSystem; label: string }>
                  ).map((u) => (
                    <button
                      key={u.id}
                      onClick={() => void updateProfile({ unitSystem: u.id })}
                      className={`min-h-[36px] rounded-xl text-xs font-semibold ${
                        profile.unitSystem === u.id
                          ? 'bg-white dark:bg-[#17171B] shadow-sm'
                          : 'text-[#5E5E66] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">
                  {isEn ? 'Optional reminders preference' : 'Preferencia de recordatorios'}
                </p>
                <p className="text-[11px] text-[#8A8A94]">
                  {isEn
                    ? 'Web push alerts depend on iOS Safari PWA version.'
                    : 'Las alertas en segundo plano dependen de la versión de iOS Safari.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={profile.notificationsEnabled}
                onClick={() =>
                  void updateProfile({ notificationsEnabled: !profile.notificationsEnabled })
                }
                className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
                  profile.notificationsEnabled
                    ? 'bg-[#4D8C6D]'
                    : 'bg-black/15 dark:bg-white/20'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                    profile.notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          <PWAInstallButton language={profile.language} />
        </div>

        {/* Right column */}
        <div className="lg:col-span-6 space-y-4">
          {/* Preferences & Allergies */}
          <section className="surface-card rounded-3xl p-5 space-y-4">
            <div className="space-y-2">
              <h2 className="font-display text-sm font-semibold">
                {isEn ? 'Dietary preferences' : 'Preferencias alimentarias'}
              </h2>
              <div className="flex flex-wrap gap-2">
                {DIET_OPTIONS.map((opt) => {
                  const active = profile.dietaryPreferences.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => togglePref('dietaryPreferences', opt.id)}
                      className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
                          : 'bg-[#F7F7F5] dark:bg-[#222228] text-[#5E5E66] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {isEn ? opt.en : opt.es}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.07]">
              <h2 className="font-display text-sm font-semibold">
                {isEn ? 'Allergies & intolerances' : 'Alergias e intolerancias'}
              </h2>
              <div className="flex flex-wrap gap-2">
                {ALLERGY_OPTIONS.map((opt) => {
                  const active = profile.allergies.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => togglePref('allergies', opt.id)}
                      className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#D95E50] text-white'
                          : 'bg-[#F7F7F5] dark:bg-[#222228] text-[#5E5E66] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {isEn ? opt.en : opt.es}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.07] space-y-2">
              <label className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                {isEn ? 'Optional water reference (ml/day)' : 'Referencia orientativa de agua (ml/día)'}
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  max={10000}
                  step={250}
                  value={waterDraft}
                  onChange={(e) => setWaterDraft(e.target.value)}
                  className="flex-1 h-11 px-3.5 rounded-2xl bg-[#F7F7F5] dark:bg-[#222228] text-base sm:text-sm tabular-nums focus:outline-none"
                />
                <button
                  onClick={() => {
                    const v = Math.max(0, Math.min(10000, Math.round(Number(waterDraft) || 2000)));
                    void updateProfile({ waterReferenceMl: v });
                    showToast(isEn ? 'Updated' : 'Actualizado', 'success');
                  }}
                  className="h-11 px-4 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-semibold"
                >
                  {isEn ? 'Save' : 'Guardar'}
                </button>
              </div>
            </div>
          </section>

          {/* Data Management & Privacy */}
          <section className="surface-card rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold">
              {isEn ? 'Data & privacy' : 'Gestión de datos y privacidad'}
            </h2>
            <p className="text-xs text-[#8A8A94] leading-relaxed">
              {isEn
                ? 'Export your full nutrition journal anytime or permanently remove all your data.'
                : 'Exporta tu diario cuando lo necesites o elimina permanentemente tus datos personales.'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={exportDataJSON}
                className="min-h-[44px] rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                {isEn ? 'Export JSON' : 'Exportar JSON'}
              </button>
              <button
                onClick={exportMealsCSV}
                className="min-h-[44px] rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                {isEn ? 'Export CSV' : 'Exportar CSV'}
              </button>
            </div>

            <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.07]">
              {!confirmWipe ? (
                <button
                  onClick={() => setConfirmWipe(true)}
                  className="w-full min-h-[44px] rounded-2xl text-[#D95E50] bg-[#D95E50]/8 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  {isEn ? 'Delete account & all data' : 'Eliminar cuenta y todos los datos'}
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-[#D95E50] font-medium">
                    {isEn
                      ? 'This permanently removes all meals, hydration, custom foods, and settings.'
                      : 'Esto eliminará de forma permanente todas tus comidas, agua, recetas y ajustes.'}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setConfirmWipe(false)}
                      className="flex-1 h-11 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-xs font-medium"
                    >
                      {isEn ? 'Cancel' : 'Cancelar'}
                    </button>
                    <button
                      onClick={async () => {
                        await deleteAllData();
                        setConfirmWipe(false);
                      }}
                      className="flex-1 h-11 rounded-2xl bg-[#D95E50] text-white text-xs font-semibold"
                    >
                      {isEn ? 'Yes, delete' : 'Sí, eliminar'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

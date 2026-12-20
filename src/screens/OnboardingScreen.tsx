import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Globe,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Language, UnitSystem } from '../models/types';
import { ALLERGY_OPTIONS, DIET_OPTIONS } from '../utils/i18n';

const TOTAL_STEPS = 9;

export const OnboardingScreen: React.FC = () => {
  const { profile, updateProfile, signInWithGoogle, user, showToast } = useApp();
  const [step, setStep] = useState(0);
  const [language, setLanguage] = useState<Language>(profile.language);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(profile.unitSystem);
  const [waterRef, setWaterRef] = useState(profile.waterReferenceMl || 2000);
  const [dietPrefs, setDietPrefs] = useState<string[]>(profile.dietaryPreferences);
  const [allergies, setAllergies] = useState<string[]>(profile.allergies);
  const [cameraState, setCameraState] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [signingIn, setSigningIn] = useState(false);

  const isEn = language === 'en';

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const handleRequestCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('denied');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      stream.getTracks().forEach((tr) => tr.stop());
      setCameraState('granted');
      showToast(isEn ? 'Camera access enabled' : 'Acceso a la cámara activado', 'success');
    } catch {
      setCameraState('denied');
      showToast(
        isEn
          ? 'Camera blocked. You can still upload photos from your gallery.'
          : 'Cámara bloqueada. Igualmente puedes subir fotos desde tu galería.',
        'default'
      );
    }
  };

  const handleLanguagePick = async (nextLang: Language) => {
    setLanguage(nextLang);
    await updateProfile({ language: nextLang });
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleComplete = async () => {
    await updateProfile({
      language,
      displayName: displayName.trim(),
      unitSystem,
      waterReferenceMl: Math.max(500, Math.min(6000, Number(waterRef) || 2000)),
      dietaryPreferences: dietPrefs,
      allergies,
      onboardingCompleted: true,
    });
  };

  const next = () => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
  const prev = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-[#F7F7F5] dark:bg-[#0D0D0F] text-[#111113] dark:text-[#F4F4F6] flex flex-col">
      {/* Top progress bar */}
      <div className="pt-safe px-5 pt-4 pb-2 max-w-2xl mx-auto w-full flex items-center gap-3">
        <button
          onClick={prev}
          disabled={step === 0}
          aria-label={isEn ? 'Back' : 'Atrás'}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-opacity ${
            step === 0
              ? 'opacity-0 pointer-events-none'
              : 'bg-black/[0.05] dark:bg-white/[0.08] active:scale-95'
          }`}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 h-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.1] overflow-hidden">
          <div
            className="h-full bg-[#111113] dark:bg-white rounded-full transition-all duration-300"
            style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        <button
          onClick={() => void handleComplete()}
          className="text-xs font-medium text-[#8A8A94] hover:text-[#111113] dark:hover:text-white whitespace-nowrap px-2 py-2"
        >
          {step < TOTAL_STEPS - 1 ? (isEn ? 'Skip' : 'Omitir') : ''}
        </button>
      </div>

      {/* Main step body */}
      <div className="flex-1 overflow-y-auto flex flex-col justify-between px-5 py-4 max-w-2xl mx-auto w-full">
        <div key={step} className="animate-fade-up flex-1 flex flex-col justify-center">
          {/* Step 0: Welcome */}
          {step === 0 && (
            <div className="space-y-6">
              <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-3xl overflow-hidden bg-[#EFEEEA] dark:bg-[#17171B]">
                <img
                  src="/src/assets/images/onboarding_hero_bowl_1797789404875.jpg"
                  alt="NUTRISCAN balanced meal"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-5 flex items-center gap-2.5 text-white">
                  <img
                    src="/pwa-192x192.png"
                    alt="NUTRISCAN"
                    className="w-8 h-8 rounded-lg object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span className="font-display font-bold tracking-tight text-lg">NUTRISCAN</span>
                </div>
              </div>
              <div className="space-y-2.5">
                <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-balance">
                  {isEn
                    ? 'Understand what you eat, without rigid rules.'
                    : 'Entiende lo que comes, sin reglas rígidas.'}
                </h1>
                <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                  {isEn
                    ? 'A calm nutrition journal built with visual AI scanning, hydration logging, and clear nutritional insights.'
                    : 'Un diario nutricional limpio con escáner visual por IA, seguimiento de hidratación y estadísticas claras con tus datos reales.'}
                </p>
              </div>
            </div>
          )}

          {/* Step 1: Smart Scanner Intro */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-3xl overflow-hidden bg-[#EFEEEA] dark:bg-[#17171B]">
                <img
                  src="/src/assets/images/onboarding_scanner_scene_1797789405172.jpg"
                  alt="Food plate scanner preview"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                {/* Minimal viewfinder overlay */}
                <div className="absolute inset-8 pointer-events-none">
                  <div className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-white rounded-tl-xl" />
                  <div className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-white rounded-tr-xl" />
                  <div className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-white rounded-bl-xl" />
                  <div className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-white rounded-br-xl" />
                </div>
              </div>
              <div className="space-y-2.5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-balance">
                  {isEn
                    ? 'Smart food scanning in seconds.'
                    : 'Escáner inteligente de tus platos.'}
                </h2>
                <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                  {isEn
                    ? 'Take a photo or choose one from your gallery. NUTRISCAN estimates ingredients, approximate grams, and macronutrients—and you always stay in control to edit.'
                    : 'Toma una foto o elige una de tu galería. NUTRISCAN estima ingredientes, gramos aproximados y macronutrientes, y siempre puedes revisar y ajustar cada valor.'}
                </p>
              </div>
            </div>
          )}

          {/* Step 2: Nutrition Journal & Hydration */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="w-full aspect-[4/3] sm:aspect-[16/10] rounded-3xl overflow-hidden bg-[#EFEEEA] dark:bg-[#17171B]">
                <img
                  src="/src/assets/images/onboarding_hydration_journal_1797789404851.jpg"
                  alt="Water glass and fresh fruit"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="space-y-2.5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-balance">
                  {isEn
                    ? 'Meals, hydration, and trends in one place.'
                    : 'Comidas, hidratación y evolución real.'}
                </h2>
                <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                  {isEn
                    ? 'Log meals manually via Open Food Facts, save your own recipes, track water effortlessly, and explore your weekly balance—without weight-loss pressure or restrictive targets.'
                    : 'Busca alimentos reales, guarda tus recetas, registra vasos de agua y consulta tus tendencias semanales. Sin metas de pérdida de peso ni objetivos restrictivos.'}
                </p>
              </div>
            </div>
          )}

          {/* Step 3: Language Selection */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center">
                <Globe className="w-6 h-6" strokeWidth={1.7} />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold">
                  {isEn ? 'Choose your language' : 'Elige tu idioma'}
                </h2>
                <p className="text-sm text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn
                    ? 'You can change this anytime in your profile.'
                    : 'Puedes cambiarlo en cualquier momento desde tu perfil.'}
                </p>
              </div>
              <div className="space-y-3">
                {[
                  { id: 'es' as const, title: 'Español', sub: 'Interfaz, escáner y asistente en español' },
                  { id: 'en' as const, title: 'English', sub: 'Interface, scanner and assistant in English' },
                ].map((opt) => {
                  const active = language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => void handleLanguagePick(opt.id)}
                      className={`w-full p-4 rounded-2xl text-left flex items-center justify-between transition-all ${
                        active
                          ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
                          : 'surface-card'
                      }`}
                    >
                      <div>
                        <p className="font-display font-semibold text-base">{opt.title}</p>
                        <p className={`text-xs mt-0.5 ${active ? 'opacity-75' : 'text-[#8A8A94]'}`}>
                          {opt.sub}
                        </p>
                      </div>
                      {active && <Check className="w-5 h-5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 4: Dietary Preferences & Allergies */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold">
                  {isEn ? 'Preferences & allergies' : 'Preferencias y alergias'}
                </h2>
                <p className="text-sm text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn
                    ? 'Optional. Helps the scanner flag possible allergens clearly.'
                    : 'Opcional. Ayuda al escáner a señalar posibles alérgenos de forma orientativa.'}
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn ? 'Dietary style' : 'Preferencias alimentarias'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {DIET_OPTIONS.map((opt) => {
                    const active = dietPrefs.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleItem(dietPrefs, opt.id, setDietPrefs)}
                        className={`min-h-[40px] px-4 rounded-xl text-sm font-medium transition-colors ${
                          active
                            ? 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
                            : 'bg-white dark:bg-[#17171B] text-[#5E5E66] dark:text-[#A1A1AA] border border-black/[0.08] dark:border-white/[0.1]'
                        }`}
                      >
                        {isEn ? opt.en : opt.es}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn ? 'Allergies or intolerances' : 'Alergias o intolerancias'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {ALLERGY_OPTIONS.map((opt) => {
                    const active = allergies.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleItem(allergies, opt.id, setAllergies)}
                        className={`min-h-[40px] px-4 rounded-xl text-sm font-medium transition-colors ${
                          active
                            ? 'bg-[#D95E50] text-white'
                            : 'bg-white dark:bg-[#17171B] text-[#5E5E66] dark:text-[#A1A1AA] border border-black/[0.08] dark:border-white/[0.1]'
                        }`}
                      >
                        {isEn ? opt.en : opt.es}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Profile Setup */}
          {step === 5 && (
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center">
                <UserIcon className="w-6 h-6" strokeWidth={1.7} />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold">
                  {isEn ? 'Your profile' : 'Configura tu perfil'}
                </h2>
                <p className="text-sm text-[#5E5E66] dark:text-[#A1A1AA]">
                  {isEn
                    ? 'Only the essentials—no weight targets or calorie deficits.'
                    : 'Solo lo esencial: sin objetivos de peso ni déficits calóricos.'}
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                    {isEn ? 'First name (optional)' : '¿Cómo te llamamos? (opcional)'}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={isEn ? 'e.g. Alex' : 'Ej. Lucía'}
                    maxLength={80}
                    className="mt-1.5 w-full h-12 px-4 rounded-2xl bg-white dark:bg-[#17171B] border border-black/[0.08] dark:border-white/[0.1] text-base sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-[#111113]/20 dark:focus:ring-white/25"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                    {isEn ? 'Units' : 'Sistema de unidades'}
                  </label>
                  <div className="grid grid-cols-2 gap-2 mt-1.5 p-1 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228]">
                    {[
                      { id: 'metric' as const, label: isEn ? 'Metric (g, ml)' : 'Métrico (g, ml)' },
                      { id: 'imperial' as const, label: isEn ? 'Imperial (oz)' : 'Imperial (oz)' },
                    ].map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setUnitSystem(u.id)}
                        className={`min-h-[42px] rounded-xl text-sm font-medium transition-colors ${
                          unitSystem === u.id
                            ? 'bg-white dark:bg-[#17171B] text-[#111113] dark:text-white shadow-sm'
                            : 'text-[#5E5E66] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {u.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#5E5E66] dark:text-[#A1A1AA]">
                    {isEn
                      ? 'Optional daily water reference (ml)'
                      : 'Referencia orientativa de agua al día (ml)'}
                  </label>
                  <input
                    type="number"
                    min={500}
                    max={6000}
                    step={250}
                    value={waterRef}
                    onChange={(e) => setWaterRef(Number(e.target.value) || 2000)}
                    className="mt-1.5 w-full h-12 px-4 rounded-2xl bg-white dark:bg-[#17171B] border border-black/[0.08] dark:border-white/[0.1] text-base sm:text-[15px] tabular-nums focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 6: Camera & Gallery Permission */}
          {step === 6 && (
            <div className="space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] flex items-center justify-center">
                <Camera className="w-7 h-7" strokeWidth={1.7} />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold">
                  {isEn ? 'Camera & photo access' : 'Permisos de cámara y galería'}
                </h2>
                <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                  {isEn
                    ? 'Allow camera access to scan meals in real time. Photos are analyzed on request and are not saved indefinitely to the cloud.'
                    : 'Activa la cámara para escanear platos en directo. Las fotografías se analizan bajo demanda y no se almacenan indefinidamente en la nube.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRequestCamera()}
                className="w-full h-12 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Camera className="w-4 h-4" />
                {cameraState === 'granted'
                  ? isEn
                    ? 'Camera enabled'
                    : 'Cámara activada'
                  : cameraState === 'denied'
                    ? isEn
                      ? 'Use photo gallery instead'
                      : 'Usaremos la galería cuando quieras'
                    : isEn
                      ? 'Enable camera access'
                      : 'Permitir acceso a la cámara'}
              </button>
            </div>
          )}

          {/* Step 7: Optional Account */}
          {step === 7 && (
            <div className="space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center">
                <ShieldCheck className="w-7 h-7" strokeWidth={1.7} />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold">
                  {isEn ? 'Sync across devices (optional)' : 'Sincroniza tu diario (opcional)'}
                </h2>
                <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                  {isEn
                    ? 'Sign in with Google to back up your meals, hydration, and recipes privately in Cloud Firestore, or keep everything on this device.'
                    : 'Inicia sesión con Google para guardar y sincronizar tus comidas, agua y recetas de forma privada en la nube, o continúa usando modo local en este dispositivo.'}
                </p>
              </div>

              {user ? (
                <div className="surface-card rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#4D8C6D]/15 text-[#4D8C6D] flex items-center justify-center">
                    <Check className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{user.displayName || user.email}</p>
                    <p className="text-xs text-[#8A8A94] truncate">
                      {isEn ? 'Cloud sync ready' : 'Sincronización lista'}
                    </p>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="surface-card w-full h-13 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 text-[#4D8C6D]" />
                  {signingIn
                    ? isEn
                      ? 'Connecting...'
                      : 'Conectando...'
                    : isEn
                      ? 'Continue with Google'
                      : 'Continuar con Google'}
                </button>
              )}
            </div>
          )}

          {/* Step 8: Ready */}
          {step === 8 && (
            <div className="space-y-6 text-center py-6">
              <div className="w-20 h-20 mx-auto rounded-3xl overflow-hidden shadow-md">
                <img
                  src="/pwa-192x192.png"
                  alt="NUTRISCAN"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h2 className="font-display text-3xl font-bold">
                  {displayName.trim()
                    ? isEn
                      ? `All set, ${displayName.trim()}.`
                      : `Todo listo, ${displayName.trim()}.`
                    : isEn
                      ? 'All set to begin.'
                      : 'Todo listo para empezar.'}
                </h2>
                <p className="text-[15px] text-[#5E5E66] dark:text-[#A1A1AA] leading-relaxed">
                  {isEn
                    ? 'Your dashboard starts clean with zero fictional records. Scan your first meal or add one manually whenever you are ready.'
                    : 'Tu panel empieza limpio, sin datos ficticios. Escanea tu primera comida o regístrala manualmente cuando quieras.'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom primary button */}
        <div className="pt-6 pb-safe">
          <button
            type="button"
            onClick={() => (step === TOTAL_STEPS - 1 ? void handleComplete() : next())}
            className="w-full h-14 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-[15px] font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
          >
            <span>
              {step === TOTAL_STEPS - 1
                ? isEn
                  ? 'Open NUTRISCAN'
                  : 'Entrar a NUTRISCAN'
                : step === 0
                  ? isEn
                    ? 'Get started'
                    : 'Comenzar'
                  : isEn
                    ? 'Continue'
                    : 'Continuar'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

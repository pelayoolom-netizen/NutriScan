import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../models/types';

interface Props {
  language: Language;
  variant?: 'row' | 'compact';
}

export const PWAInstallButton: React.FC<Props> = ({ language, variant = 'row' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const isEn = language === 'en';

  if (isInstallable) {
    return (
      <button
        onClick={() => void install()}
        className={
          variant === 'compact'
            ? 'min-h-[40px] px-3.5 rounded-xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform'
            : 'w-full min-h-[52px] px-4 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform'
        }
      >
        <Download className="w-4 h-4" strokeWidth={1.9} />
        {isEn ? 'Install NUTRISCAN' : 'Instalar NUTRISCAN'}
      </button>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowIOSGuide(true)}
        className={
          variant === 'compact'
            ? 'min-h-[40px] px-3 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] text-[#111113] dark:text-[#F4F4F6] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-transform'
            : 'w-full min-h-[52px] px-4 rounded-2xl bg-[#EFEEEA] dark:bg-[#222228] text-[#111113] dark:text-[#F4F4F6] text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform'
        }
      >
        <Download className="w-4 h-4" strokeWidth={1.9} />
        {isIOS
          ? isEn
            ? 'Add to iPhone Home Screen'
            : 'Instalar en iPhone (Safari)'
          : isEn
            ? 'How to install app'
            : 'Cómo instalar la app'}
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="surface-card w-full max-w-sm rounded-3xl p-6 space-y-5 animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  {isEn ? 'Install on iPhone' : 'Instalar en tu iPhone'}
                </h3>
                <p className="text-sm text-[#5E5E66] dark:text-[#A1A1AA] mt-1">
                  {isEn
                    ? 'Use NUTRISCAN full screen like a native app from Safari.'
                    : 'Usa NUTRISCAN a pantalla completa desde tu pantalla de inicio.'}
                </p>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                aria-label={isEn ? 'Close' : 'Cerrar'}
                className="min-w-[40px] min-h-[40px] -mr-2 -mt-2 rounded-full flex items-center justify-center text-[#5E5E66] dark:text-[#A1A1AA] hover:bg-[#EFEEEA] dark:hover:bg-[#222228]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center shrink-0">
                  <Share className="w-4 h-4" strokeWidth={1.8} />
                </span>
                <div>
                  <p className="font-medium">
                    {isEn ? '1. Tap Share in Safari' : '1. Pulsa Compartir en Safari'}
                  </p>
                  <p className="text-[#5E5E66] dark:text-[#A1A1AA] text-xs mt-0.5">
                    {isEn
                      ? 'Located at the bottom bar of Safari on iPhone.'
                      : 'En la barra inferior de Safari.'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#EFEEEA] dark:bg-[#222228] flex items-center justify-center shrink-0">
                  <PlusSquare className="w-4 h-4" strokeWidth={1.8} />
                </span>
                <div>
                  <p className="font-medium">
                    {isEn ? '2. Add to Home Screen' : '2. Añadir a pantalla de inicio'}
                  </p>
                  <p className="text-[#5E5E66] dark:text-[#A1A1AA] text-xs mt-0.5">
                    {isEn
                      ? 'Confirm with Add to launch NUTRISCAN with offline support.'
                      : 'Confirma con Añadir para usar NUTRISCAN a pantalla completa.'}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#8A8A94] dark:text-[#71717A]">
              {isEn
                ? 'Note: Safari PWAs support camera, photo library, and local offline storage, while background push reminders depend on iOS version.'
                : 'Nota: En Safari iOS funcionan la cámara, la galería y el almacenamiento local sin conexión; algunas funciones nativas dependen de la versión de iOS.'}
            </p>

            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full h-12 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold active:scale-[0.98] transition-transform"
            >
              {isEn ? 'Got it' : 'Entendido'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

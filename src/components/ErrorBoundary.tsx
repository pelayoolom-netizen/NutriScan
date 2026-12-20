import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Ha ocurrido un error inesperado.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('NUTRISCAN ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F7F5] dark:bg-[#0D0D0F] p-6">
          <div className="surface-card max-w-sm w-full rounded-3xl p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-semibold">Algo no salió como esperábamos</h1>
            <p className="text-sm text-[#5E5E66] dark:text-[#A1A1AA] break-words">
              Tus registros locales siguen a salvo. Recarga la aplicación para continuar.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full h-12 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <RefreshCw className="w-4 h-4" />
              Recargar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

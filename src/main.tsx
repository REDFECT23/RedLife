import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { applyPlatformClasses } from './game/platform';
import './index.css';

// Android, iOS, desktop and installed shortcuts all get their own CSS hook.
applyPlatformClasses();

// Installable app: register the offline shell in production builds only.
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || '/';
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => undefined);
  });
}

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen w-full bg-[#121316] text-[#EDEAE2] flex items-center justify-center p-6">
          <div className="ink-panel max-w-md w-full p-6 space-y-4">
            <h1 className="font-display text-2xl font-bold text-red-400">
              Сбой запуска игры
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed">
              Произошла ошибка при инициализации интерфейса или игрового движка.
            </p>
            <div className="p-3 bg-[#0D0E12] border border-[#292D36] text-xs font-mono-num text-amber-300 break-words">
              {this.state.error.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-base font-bold ink-btn cursor-pointer"
            >
              Перезагрузить игру
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

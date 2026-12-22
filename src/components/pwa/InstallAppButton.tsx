'use client';

import { useEffect, useState } from 'react';
import { Download, Smartphone, CheckCircle2 } from 'lucide-react';
import type { BeforeInstallPromptEvent } from '@/components/pwa/PwaRegister';

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));

    if (window.__akdemyDeferredPrompt) {
      setDeferredPrompt(window.__akdemyDeferredPrompt);
    }

    const onAvailable = () => {
      setDeferredPrompt(window.__akdemyDeferredPrompt || null);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('akdemy-install-available', onAvailable);
    window.addEventListener('akdemy-installed', onInstalled);
    return () => {
      window.removeEventListener('akdemy-install-available', onAvailable);
      window.removeEventListener('akdemy-installed', onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    window.__akdemyDeferredPrompt = null;
    setDeferredPrompt(null);
  }

  if (isInstalled) {
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-emerald-800">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        App AKdemypro instalada en este dispositivo
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-slate-900 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <img
          src="/icons/icon-192.png"
          alt="AKdemypro"
          className="w-12 h-12 rounded-2xl border border-slate-700 shrink-0"
        />
        <div>
          <p className="text-sm font-bold flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            Instalar AKdemypro en tu celular
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            {isIos
              ? 'En Safari toca el botón Compartir y luego "Agregar a pantalla de inicio".'
              : deferredPrompt
              ? 'Ábrela a pantalla completa desde tu inicio como app nativa.'
              : 'En Chrome toca el menú (⋮) y elige "Instalar aplicación" o "Agregar a pantalla principal".'}
          </p>
        </div>
      </div>

      {deferredPrompt && (
        <button
          type="button"
          onClick={handleInstall}
          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition"
        >
          <Download className="w-4 h-4" />
          Instalar ahora
        </button>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Download, X, Share, PlusSquare, MoreVertical, Smartphone } from 'lucide-react';
import type { BeforeInstallPromptEvent } from '@/components/pwa/PwaRegister';

export function TopInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(true); // empieza oculto hasta verificar en cliente para evitar parpadeo
  const [dismissed, setDismissed] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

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
      setShowGuideModal(false);
    };

    window.addEventListener('akdemy-install-available', onAvailable);
    window.addEventListener('akdemy-installed', onInstalled);
    return () => {
      window.removeEventListener('akdemy-install-available', onAvailable);
      window.removeEventListener('akdemy-installed', onInstalled);
    };
  }, []);

  async function handleClickInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      window.__akdemyDeferredPrompt = null;
      setDeferredPrompt(null);
      return;
    }

    // En iPhone Safari o navegadores sin prompt automático, mostrar guía visual de 2 pasos
    setShowGuideModal(true);
  }

  if (isInstalled || dismissed) return null;

  return (
    <>
      <div className="bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 text-white px-3 py-2 shadow-sm lg:pl-64">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/icons/icon-192.png"
              alt="AKdemypro"
              className="w-7 h-7 rounded-lg border border-white/30 shrink-0 shadow-xs"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold leading-tight truncate">
                Instala AKdemypro en tu celular
              </p>
              <p className="text-[10px] text-emerald-50 leading-tight truncate hidden sm:block">
                Ábrela rápido a pantalla completa desde tu inicio como app nativa
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleClickInstall}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-extrabold shadow-sm active:scale-95 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar aquí
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Cerrar aviso de instalación"
              className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal guía visual de 2 pasos (iPhone Safari / Android sin prompt directo) */}
      {showGuideModal && (
        <div className="fixed inset-0 z-[75] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/icons/icon-192.png"
                  alt="AKdemypro"
                  className="w-9 h-9 rounded-xl border border-slate-200"
                />
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Instalar AKdemypro
                  </h2>
                  <p className="text-[11px] text-slate-500">En solo 2 toques (gratis, sin Play Store)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm text-slate-700">
              {isIos ? (
                <>
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                      <Share className="w-4 h-4" />
                    </div>
                    <p className="text-xs leading-relaxed">
                      <strong>Paso 1:</strong> Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <PlusSquare className="w-4 h-4" />
                    </div>
                    <p className="text-xs leading-relaxed">
                      <strong>Paso 2:</strong> Desliza y toca{' '}
                      <strong>&quot;Agregar a pantalla de inicio&quot;</strong> y luego{' '}
                      <strong>Agregar</strong>.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-800 flex items-center justify-center shrink-0">
                      <MoreVertical className="w-4 h-4" />
                    </div>
                    <p className="text-xs leading-relaxed">
                      <strong>Paso 1:</strong> Toca el menú de 3 puntos (<strong>⋮</strong>) arriba a la derecha de Chrome (o el ícono de instalar en la barra de dirección).
                    </p>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <p className="text-xs leading-relaxed">
                      <strong>Paso 2:</strong> Selecciona{' '}
                      <strong>&quot;Instalar aplicación&quot;</strong> o{' '}
                      <strong>&quot;Agregar a pantalla principal&quot;</strong>.
                    </p>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs mt-1"
              >
                ¡Entendido!
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

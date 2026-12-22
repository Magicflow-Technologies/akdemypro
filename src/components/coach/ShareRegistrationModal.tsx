'use client';

import { useState } from 'react';
import { X, MessageCircle, Copy, Check, ExternalLink, Link2 } from 'lucide-react';
import { getAppBaseUrl } from '@/lib/supabase/config';
import { buildRegistrationFormWhatsAppUrl } from '@/lib/whatsapp';
import type { Academy } from '@/types/database';

interface ShareRegistrationModalProps {
  academy: Academy;
  onClose: () => void;
}

export function ShareRegistrationModal({ academy, onClose }: ShareRegistrationModalProps) {
  const [targetPhone, setTargetPhone] = useState('');
  const [copied, setCopied] = useState(false);

  const registrationUrl = `${getAppBaseUrl()}/registro/${academy.id}`;
  const whatsappUrl = buildRegistrationFormWhatsAppUrl({
    academyName: academy.name,
    coachName: academy.coach_name,
    registrationUrl,
    phone: targetPhone.trim() || undefined,
  });

  function handleCopy() {
    navigator.clipboard.writeText(registrationUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Enviar Formulario de Registro</h2>
              <p className="text-xs text-slate-500">El padre llena los datos y el jugador se crea solo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-[11px] font-bold uppercase text-slate-400">Enlace de tu academia</p>
            <p className="text-xs font-mono text-slate-700 break-all">{registrationUrl}</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 py-2 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '¡Enlace copiado!' : 'Copiar enlace'}
              </button>
              <a
                href={registrationUrl}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Probar
              </a>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              WhatsApp del padre (opcional)
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={targetPhone}
              onChange={(e) => setTargetPhone(e.target.value)}
              placeholder="Ej. 987654321 (o déjalo vacío para elegir contacto)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-md shadow-emerald-600/20"
          >
            <MessageCircle className="w-4 h-4" />
            Enviar formulario por WhatsApp
          </a>

          <p className="text-[11px] text-slate-400 text-center">
            Posición natural y pierna hábil son opcionales para el padre; podrás actualizarlas luego desde la ficha del alumno.
          </p>
        </div>
      </div>
    </div>
  );
}

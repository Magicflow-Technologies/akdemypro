'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  X,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Sun,
  Users,
  Wallet,
  CalendarDays,
  ClipboardCheck,
  Mic,
  CheckCircle2,
} from 'lucide-react';

interface TourStep {
  id: string;
  target: string | null; // data-tour attribute
  title: string;
  description: string;
  tip?: string;
  icon: 'logo' | 'hoy' | 'alumnos' | 'pagos' | 'horario' | 'asistencia' | 'ia';
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    target: null,
    title: '¡Bienvenido a AKdemypro!',
    description:
      'En menos de 30 segundos te mostramos para qué sirve cada botón y cómo usar tu Asistente IA por voz en la cancha.',
    tip: 'Puedes repetir esta guía cuando quieras desde el ícono "?" arriba o en Mi Academia.',
    icon: 'logo',
  },
  {
    id: 'hoy',
    target: 'nav-hoy',
    title: '1. Hoy (Tu centro de mando)',
    description:
      'Lo primero que verás cada mañana: alertas de pagos que vencen hoy o están atrasados (con botón de WhatsApp en 1 toque), tus clases del día y el aviso de evaluaciones quincenales.',
    icon: 'hoy',
  },
  {
    id: 'alumnos',
    target: 'nav-alumnos',
    title: '2. Alumnos y Formulario Público',
    description:
      'Aquí llevas todas las fichas de jugadores y familias. Toca "Enviar formulario de registro" para mandar un link por WhatsApp y que el propio padre registre a su hijo sin que tengas que digitar.',
    tip: 'Dentro de cada alumno también encuentras su Portal Web para Padres y su PIN de acceso.',
    icon: 'alumnos',
  },
  {
    id: 'pagos',
    target: 'nav-pagos',
    title: '3. Pagos y Caja Semanal',
    description:
      'Controla cobros semanales y uniformes en Yape, Plin, Efectivo o Transferencia. Puedes cambiar la vista a "Por familia" para cobrar hermanos en un solo toque y subir capturas de comprobante.',
    icon: 'pagos',
  },
  {
    id: 'horario',
    target: 'nav-horario',
    title: '4. Horario y Mi Academia',
    description:
      'Organiza tus grupos y clases 1 a 1 de lunes a domingo (adiós hojas impresas). En "Mi Academia / Yape" configuras tus números de pago y puedes instalar AKdemypro como App en tu celular.',
    icon: 'horario',
  },
  {
    id: 'asistencia',
    target: 'nav-asistencia',
    title: '5. Tomar Asistencia en 15 segundos',
    description:
      'Marca Presente, Faltó o Justificado con un toque desde la cancha. El historial se refleja automáticamente en el portal que ven los padres.',
    icon: 'asistencia',
  },
  {
    id: 'ia',
    target: 'ai-fab',
    title: '6. Asistente IA por Voz y Texto',
    description:
      '¡Tu mano derecha en la cancha! Abre este botón flotante, pulsa el micrófono y dicta con naturalidad: "Maycol pagó 50 por Yape", "Evalúa a Mateo técnica 8..." o "Agrega horario los viernes a las 5pm".',
    tip: 'El micrófono escribe el texto en vivo para que lo revises antes de enviar, y siempre te pedirá confirmar antes de guardar.',
    icon: 'ia',
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface OnboardingTourProps {
  academyId: string;
  academyName: string;
  coachName: string;
}

export function triggerAkdemyTour() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('akdemy-start-tour'));
  }
}

export function OnboardingTour({ academyId, academyName, coachName }: OnboardingTourProps) {
  const storageKey = `akdemypro_tour_seen_${academyId}`;
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);

  const measureTarget = useCallback((targetAttr: string | null) => {
    if (!targetAttr || typeof window === 'undefined') {
      setTargetRect(null);
      return;
    }

    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(`[data-tour="${targetAttr}"]`)
    );
    const visible = candidates.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });

    if (!visible) {
      setTargetRect(null);
      return;
    }

    const r = visible.getBoundingClientRect();
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, []);

  // Auto-iniciar solo la primera vez que entra esta academia en el dispositivo
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const seen = window.localStorage.getItem(storageKey);
      if (!seen) {
        const timer = setTimeout(() => {
          setStepIndex(0);
          setActive(true);
        }, 450);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  // Permitir relanzar el tour desde cualquier botón "?" o "Ver guía"
  useEffect(() => {
    const onStart = () => {
      setStepIndex(0);
      setActive(true);
    };
    window.addEventListener('akdemy-start-tour', onStart);
    return () => window.removeEventListener('akdemy-start-tour', onStart);
  }, []);

  // Medir el elemento resaltado cuando cambia el paso o el tamaño de pantalla
  useEffect(() => {
    if (!active) return;
    const step = TOUR_STEPS[stepIndex];
    measureTarget(step?.target || null);

    const onResize = () => measureTarget(step?.target || null);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [active, stepIndex, measureTarget]);

  function finishTour() {
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // ignore
    }
    setActive(false);
    setTargetRect(null);
  }

  if (!active) return null;

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  function renderIcon() {
    switch (step.icon) {
      case 'logo':
        return (
          <img
            src="/icons/icon-192.png"
            alt="AKdemypro"
            className="w-12 h-12 rounded-2xl border border-slate-200 shadow-sm shrink-0"
          />
        );
      case 'hoy':
        return (
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Sun className="w-5 h-5" />
          </div>
        );
      case 'alumnos':
        return (
          <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        );
      case 'pagos':
        return (
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        );
      case 'horario':
        return (
          <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
        );
      case 'asistencia':
        return (
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
        );
      case 'ia':
        return (
          <div className="w-11 h-11 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
            <Mic className="w-5 h-5" />
          </div>
        );
    }
  }

  return (
    <div className="fixed inset-0 z-[70] pointer-events-auto">
      {/* Fondo oscuro suave */}
      <div
        className="absolute inset-0 bg-slate-950/70 transition-opacity"
        onClick={finishTour}
      />

      {/* Resaltado Spotlight sobre el botón real */}
      {targetRect && (
        <div
          className="fixed pointer-events-none rounded-2xl ring-4 ring-emerald-400 bg-white/10 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] transition-all duration-300 z-[71]"
          style={{
            top: Math.max(4, targetRect.top - 6),
            left: Math.max(4, targetRect.left - 6),
            width: targetRect.width + 12,
            height: targetRect.height + 12,
          }}
        />
      )}

      {/* Tarjeta explicativa (centrada y siempre legible en móvil y desktop) */}
      <div className="fixed inset-0 z-[72] flex items-center justify-center p-4 pointer-events-none">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden pointer-events-auto animate-in fade-in zoom-in-95 duration-200">
          {/* Barra superior de progreso */}
          <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                <Sparkles className="w-3 h-3" />
                Guía {stepIndex + 1} de {TOUR_STEPS.length}
              </span>
            </div>
            <button
              type="button"
              onClick={finishTour}
              className="text-xs font-semibold text-slate-400 hover:text-slate-700 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100"
            >
              Saltar
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Indicador de puntos */}
          <div className="px-5 pt-3 flex gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <div
                key={s.id}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  idx <= stepIndex ? 'bg-emerald-600' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>

          {/* Contenido del paso */}
          <div className="p-5 space-y-3.5">
            <div className="flex items-start gap-3.5">
              {renderIcon()}
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-slate-900 leading-snug">
                  {isFirst ? `¡Hola ${coachName}, bienvenido a AKdemypro!` : step.title}
                </h2>
                {isFirst && (
                  <p className="text-xs font-semibold text-emerald-700 mt-0.5">{academyName}</p>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{step.description}</p>

            {step.tip && (
              <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-100 text-xs text-emerald-900 font-medium leading-relaxed">
                💡 {step.tip}
              </div>
            )}
          </div>

          {/* Botones de navegación */}
          <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1 hover:bg-slate-100 transition"
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={finishTour}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                ¡Entendido, empezar!
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 transition"
              >
                Siguiente
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

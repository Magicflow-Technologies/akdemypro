'use client';

import { useState } from 'react';
import { X, Loader2, CheckCircle2, MessageCircle, Video } from 'lucide-react';
import { getAppBaseUrl } from '@/lib/supabase/config';
import { buildEvaluationWhatsAppUrl } from '@/lib/whatsapp';
import type { EvaluationRecord } from '@/types/database';

interface EvaluationModalProps {
  academyId: string;
  playerId: string;
  playerName: string;
  guardian?: {
    full_name: string;
    whatsapp_phone: string;
    portal_token: string;
  } | null;
  lastEvaluation?: EvaluationRecord | null;
  onClose: () => void;
  onSaved: () => void;
}

const PILLARS = [
  { key: 'technique', label: 'Técnica', hint: 'Control, pase, conducción, remate' },
  { key: 'physical', label: 'Físico', hint: 'Velocidad, resistencia, coordinación' },
  { key: 'tactics', label: 'Juego / Táctica', hint: 'Ubicación, lectura, decisiones' },
  { key: 'attitude', label: 'Actitud y Disciplina', hint: 'Puntualidad, esfuerzo, respeto' },
] as const;

export function EvaluationModal({
  academyId,
  playerId,
  playerName,
  guardian,
  lastEvaluation,
  onClose,
  onSaved,
}: EvaluationModalProps) {
  const [scores, setScores] = useState({
    technique: lastEvaluation?.technique ?? 6,
    physical: lastEvaluation?.physical ?? 6,
    tactics: lastEvaluation?.tactics ?? 6,
    attitude: lastEvaluation?.attitude ?? 8,
  });
  const [coachNote, setCoachNote] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const res = await fetch('/api/coach/evaluations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          technique: scores.technique,
          physical: scores.physical,
          tactics: scores.tactics,
          attitude: scores.attitude,
          coachNote,
          videoUrl,
          videoTitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al guardar la evaluación');
      setSavedSuccess(true);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la evaluación');
    } finally {
      setSaving(false);
    }
  }

  const portalUrl = guardian ? `${getAppBaseUrl()}/portal/${guardian.portal_token}` : '';
  const whatsappUrl = guardian
    ? buildEvaluationWhatsAppUrl({
        guardianPhone: guardian.whatsapp_phone,
        guardianName: guardian.full_name,
        playerName,
        portalUrl,
        hasVideo: Boolean(videoUrl.trim()),
      })
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
          <div>
            <h2 className="text-base font-bold text-slate-900">Evaluación Quincenal</h2>
            <p className="text-xs text-slate-500">{playerName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {savedSuccess ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">¡Evaluación guardada!</h3>
              <p className="text-sm text-slate-500 mt-1">
                El portal familiar de {playerName} ya se actualizó con los nuevos stats.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-2">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar reporte por WhatsApp al padre
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm"
              >
                Listo, cerrar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="p-5 space-y-5">
            <div className="space-y-4">
              {PILLARS.map((p) => {
                const currentVal = scores[p.key];
                const prevVal = lastEvaluation?.[p.key];
                return (
                  <div key={p.key} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-sm font-bold text-slate-900">{p.label}</span>
                        <span className="block text-[11px] text-slate-400">{p.hint}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {prevVal !== undefined && (
                          <span className="text-[11px] font-medium text-slate-400">
                            Antes: {prevVal}
                          </span>
                        )}
                        <span className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-base flex items-center justify-center">
                          {currentVal}
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={currentVal}
                      onChange={(e) =>
                        setScores((s) => ({ ...s, [p.key]: Number(e.target.value) }))
                      }
                      className="w-full accent-emerald-600 h-2 bg-slate-200 rounded-lg cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Nota corta del entrenador
                </label>
                <span className="text-[11px] text-slate-400">{coachNote.length}/220</span>
              </div>
              <textarea
                rows={2}
                maxLength={220}
                value={coachNote}
                onChange={(e) => setCoachNote(e.target.value)}
                placeholder="Ej. Mejoró el control orientado; siguiente quincena trabajaremos perfil izquierdo."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-emerald-600" />
                Video del entrenamiento (opcional)
              </p>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="Pega enlace de Instagram, TikTok, YouTube o Drive"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              {videoUrl.trim() && (
                <input
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="Título corto (ej. Circuito de definición)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              )}
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Guardar evaluación quincenal
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

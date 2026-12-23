'use client';

import { useState } from 'react';
import { X, Loader2, CheckCircle2, MessageCircle, Video, Sparkles } from 'lucide-react';
import { getAppBaseUrl } from '@/lib/supabase/config';
import { buildEvaluationWhatsAppUrl } from '@/lib/whatsapp';
import { clampHalfScore, roundOne } from '@/lib/player-progress';
import { getSportConfig } from '@/lib/sport-config';
import type { AcademySport, EvaluationRecord } from '@/types/database';

interface EvaluationModalProps {
  academyId: string;
  sport?: AcademySport;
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

export function EvaluationModal({
  sport,
  playerId,
  playerName,
  guardian,
  lastEvaluation,
  onClose,
  onSaved,
}: EvaluationModalProps) {
  const sportCfg = getSportConfig(sport);
  const pillars = [
    { key: 'technique' as const, label: 'Técnica', hint: sportCfg.pillarHints.technique },
    { key: 'physical' as const, label: 'Físico', hint: sportCfg.pillarHints.physical },
    { key: 'tactics' as const, label: 'Juego / Táctica', hint: sportCfg.pillarHints.tactics },
    { key: 'attitude' as const, label: 'Actitud y Disciplina', hint: sportCfg.pillarHints.attitude },
  ];
  const [scores, setScores] = useState({
    technique: Number(lastEvaluation?.technique ?? 6),
    physical: Number(lastEvaluation?.physical ?? 6),
    tactics: Number(lastEvaluation?.tactics ?? 6),
    attitude: Number(lastEvaluation?.attitude ?? 8),
  });
  const [coachNote, setCoachNote] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Asistente IA para sugerir cuánto subir / bajar
  const [aiObservation, setAiObservation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReasoning, setAiReasoning] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  async function handleAiSuggest() {
    if (!aiObservation.trim()) return;
    setAiLoading(true);
    setAiError(null);
    setAiReasoning(null);

    try {
      const res = await fetch('/api/coach/evaluations/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          observation: aiObservation.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo calcular sugerencia IA');

      const s = data.suggestion;
      setScores({
        technique: clampHalfScore(s.technique, scores.technique),
        physical: clampHalfScore(s.physical, scores.physical),
        tactics: clampHalfScore(s.tactics, scores.tactics),
        attitude: clampHalfScore(s.attitude, scores.attitude),
      });
      if (s.suggestedCoachNote && !coachNote.trim()) {
        setCoachNote(s.suggestedCoachNote);
      }
      setAiReasoning(s.reasoning || 'Puntajes ajustados según su evolución y asistencia.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Error consultando IA');
    } finally {
      setAiLoading(false);
    }
  }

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
            <h2 className="text-base font-bold text-slate-900">Evaluación de Rendimiento</h2>
            <p className="text-xs text-slate-500">
              {playerName} · Escala 1.0 a 10.0 (pasos de 0.5)
            </p>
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
            {/* BLOQUE IA: Ayúdame a calcular cuánto subir/bajar */}
            <div className="rounded-2xl bg-slate-900 text-white p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
                <Sparkles className="w-3.5 h-3.5" />
                ¿No sabes cuánto subir o bajar? Que la IA lo calcule por ti
              </div>
              <textarea
                rows={2}
                value={aiObservation}
                onChange={(e) => setAiObservation(e.target.value)}
                placeholder={sportCfg.evalAiPlaceholder}
                className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400">
                  Cruza su nota anterior + asistencia + rutinas trabajadas
                </span>
                <button
                  type="button"
                  disabled={aiLoading || !aiObservation.trim()}
                  onClick={handleAiSuggest}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Calcular stats
                </button>
              </div>
              {aiReasoning && (
                <p className="text-[11px] text-emerald-200 bg-emerald-500/15 border border-emerald-400/30 rounded-xl p-2">
                  {aiReasoning}
                </p>
              )}
              {aiError && (
                <p className="text-[11px] text-rose-200 bg-rose-500/20 rounded-xl p-2">{aiError}</p>
              )}
            </div>

            <div className="space-y-4">
              {pillars.map((p) => {
                const currentVal = scores[p.key];
                const prevVal = lastEvaluation ? Number(lastEvaluation[p.key]) : undefined;
                const diff = prevVal !== undefined ? roundOne(currentVal - prevVal) : null;

                return (
                  <div key={p.key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold text-slate-900">{p.label}</span>
                        <span className="block text-[11px] text-slate-400">{p.hint}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {prevVal !== undefined && (
                          <div className="text-right">
                            <span className="block text-[10px] font-medium text-slate-400">
                              Antes: {prevVal}
                            </span>
                            {diff !== null && diff !== 0 && (
                              <span
                                className={`text-[10px] font-extrabold ${
                                  diff > 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {diff > 0 ? `+${diff} ▲` : `${diff} ▼`}
                              </span>
                            )}
                          </div>
                        )}
                        <span className="min-w-11 h-9 px-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-sm flex items-center justify-center">
                          {currentVal.toFixed(1).replace('.0', '')}
                        </span>
                      </div>
                    </div>

                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={0.5}
                      value={currentVal}
                      onChange={(e) =>
                        setScores((s) => ({ ...s, [p.key]: Number(e.target.value) }))
                      }
                      className="w-full accent-emerald-600 h-2 bg-slate-200 rounded-lg cursor-pointer"
                    />

                    {prevVal !== undefined && (
                      <div className="flex items-center gap-1.5">
                        {[
                          { label: '-0.5', delta: -0.5 },
                          { label: 'Igual', delta: 0 },
                          { label: '+0.5', delta: 0.5 },
                          { label: '+1.0', delta: 1 },
                        ].map((qd) => {
                          const target = clampHalfScore(prevVal + qd.delta, prevVal);
                          const isSelected = Math.abs(currentVal - target) < 0.01;
                          return (
                            <button
                              key={qd.label}
                              type="button"
                              onClick={() =>
                                setScores((s) => ({ ...s, [p.key]: target }))
                              }
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition ${
                                isSelected
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300'
                              }`}
                            >
                              {qd.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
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
                placeholder={sportCfg.coachNotePlaceholder}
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
                  Guardar evaluación
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

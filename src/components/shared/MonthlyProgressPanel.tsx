'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  Loader2,
  Award,
  Target,
  Lock,
  Pencil,
  Check,
  X,
  CalendarDays,
  Dumbbell,
} from 'lucide-react';
import {
  computePlayerProgressAnalytics,
  formatMonthKeyLabel,
  type PlayerSessionAttendance,
} from '@/lib/player-progress';
import type {
  EvaluationRecord,
  PlayerMonthlyReport,
  ProjectionLevel,
} from '@/types/database';

interface MonthlyProgressPanelProps {
  mode: 'coach' | 'parent';
  playerId: string;
  playerName: string;
  todayISO: string;
  evaluations: EvaluationRecord[];
  attendance: PlayerSessionAttendance[];
  reports: PlayerMonthlyReport[];
  canEdit?: boolean;
}

const PROJECTION_STYLES: Record<
  ProjectionLevel,
  { badge: string; box: string; emoji: string }
> = {
  destacada: {
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    box: 'from-slate-900 via-emerald-950 to-slate-900 border-emerald-500/30',
    emoji: '🌟',
  },
  crecimiento: {
    badge: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
    box: 'from-slate-900 via-slate-900 to-sky-950 border-sky-500/30',
    emoji: '📈',
  },
  desarrollo: {
    badge: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
    box: 'from-slate-900 via-slate-900 to-violet-950 border-violet-500/30',
    emoji: '🛠️',
  },
  refuerzo: {
    badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
    box: 'from-slate-900 via-slate-900 to-amber-950 border-amber-500/30',
    emoji: '🎯',
  },
};

function formatDelta(val: number | null): string {
  if (val === null) return '';
  if (val > 0) return `+${val} ▲`;
  if (val < 0) return `${val} ▼`;
  return '0 =';
}

export function MonthlyProgressPanel({
  mode,
  playerId,
  playerName,
  todayISO,
  evaluations,
  attendance,
  reports,
  canEdit = false,
}: MonthlyProgressPanelProps) {
  const router = useRouter();
  const currentMonthKey = todayISO.slice(0, 7);

  const analytics = useMemo(
    () => computePlayerProgressAnalytics(evaluations, attendance, currentMonthKey),
    [evaluations, attendance, currentMonthKey]
  );

  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    analytics.months[0]?.monthKey || currentMonthKey
  );
  const [localReports, setLocalReports] = useState<PlayerMonthlyReport[]>(reports);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Edición rápida del texto público / privado (solo coach)
  const [editingReport, setEditingReport] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editPrivateNote, setEditPrivateNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const activeMonth =
    analytics.months.find((m) => m.monthKey === selectedMonthKey) || analytics.months[0];

  const activeReport =
    localReports.find((r) => r.month_key === selectedMonthKey) ||
    (selectedMonthKey === currentMonthKey ? localReports[0] || null : null);

  async function handleGenerateReport() {
    setGenerating(true);
    setGenError(null);
    try {
      const res = await fetch('/api/coach/monthly-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          monthKey: selectedMonthKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo generar el informe mensual.');

      const saved = data.report as PlayerMonthlyReport;
      setLocalReports((prev) => {
        const filtered = prev.filter((r) => r.month_key !== saved.month_key);
        return [saved, ...filtered].sort((a, b) => b.month_key.localeCompare(a.month_key));
      });
      router.refresh();
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Error generando informe IA.');
    } finally {
      setGenerating(false);
    }
  }

  function startEditing(rep: PlayerMonthlyReport) {
    setEditTitle(rep.projection_title);
    setEditSummary(rep.parent_summary);
    setEditPrivateNote(rep.coach_private_note || '');
    setEditingReport(true);
  }

  async function handleSaveReportEdit() {
    if (!activeReport) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/coach/monthly-reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeReport.id,
          projectionTitle: editTitle,
          parentSummary: editSummary,
          coachPrivateNote: editPrivateNote,
        }),
      });
      const data = await res.json();
      if (res.ok && data.report) {
        const updated = data.report as PlayerMonthlyReport;
        setLocalReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        setEditingReport(false);
        router.refresh();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  if (!activeMonth) return null;

  const projStyle = activeReport
    ? PROJECTION_STYLES[activeReport.projection_level] || PROJECTION_STYLES.desarrollo
    : PROJECTION_STYLES.desarrollo;

  return (
    <div className="space-y-4">
      {/* BLOQUE 1: RESUMEN MENSUAL + SEMÁFORO DE EVOLUCIÓN */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" />
              Seguimiento Mensual
            </p>
            <h3 className="text-base font-extrabold text-slate-900">
              Resumen de {formatMonthKeyLabel(activeMonth.monthKey, true)}
            </h3>
          </div>

          <select
            value={selectedMonthKey}
            onChange={(e) => {
              setSelectedMonthKey(e.target.value);
              setEditingReport(false);
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
          >
            {analytics.months.map((m) => (
              <option key={m.monthKey} value={m.monthKey}>
                {m.monthLabel}
                {m.avgOverall !== null ? ` (${m.avgOverall})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* KPIs del Mes */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {/* Asistencia del mes */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-400">Asistencia mes</p>
            <p className="text-xl font-extrabold text-slate-900 mt-0.5">
              {activeMonth.attendancePct !== null ? `${activeMonth.attendancePct}%` : '—'}
            </p>
            <p className="text-[11px] text-slate-500">
              {activeMonth.sessionsTotal > 0
                ? `${activeMonth.presentCount} de ${activeMonth.sessionsTotal} sesiones`
                : 'Sin sesiones registradas'}
            </p>
          </div>

          {/* Promedio del mes y tendencia */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-400">Rendimiento mes</p>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <p className="text-xl font-extrabold text-slate-900">
                {activeMonth.avgOverall !== null ? activeMonth.avgOverall.toFixed(1) : '—'}
              </p>
              {activeMonth.deltaOverall !== null && (
                <span
                  className={`text-xs font-extrabold inline-flex items-center gap-0.5 ${
                    activeMonth.trendStatus === 'subio'
                      ? 'text-emerald-600'
                      : activeMonth.trendStatus === 'bajo'
                        ? 'text-rose-600'
                        : 'text-slate-500'
                  }`}
                >
                  {activeMonth.trendStatus === 'subio' && <TrendingUp className="w-3.5 h-3.5" />}
                  {activeMonth.trendStatus === 'bajo' && <TrendingDown className="w-3.5 h-3.5" />}
                  {activeMonth.trendStatus === 'estable' && <Minus className="w-3.5 h-3.5" />}
                  {formatDelta(activeMonth.deltaOverall)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {activeMonth.comparedAgainstLabel
                ? `vs ${activeMonth.comparedAgainstLabel}`
                : activeMonth.evalCount > 0
                  ? `${activeMonth.evalCount} evaluación(es)`
                  : 'Sin evaluación este mes'}
            </p>
          </div>

          {/* Evolución histórica acumulada */}
          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3">
            <p className="text-[10px] font-bold uppercase text-emerald-700">Evolución total</p>
            <p className="text-xl font-extrabold text-emerald-900 mt-0.5">
              {analytics.historicalDelta !== null
                ? `${analytics.historicalDelta > 0 ? '+' : ''}${analytics.historicalDelta}`
                : analytics.historicalCurrentAvg !== null
                  ? analytics.historicalCurrentAvg.toFixed(1)
                  : '—'}
            </p>
            <p className="text-[11px] text-emerald-700">
              {analytics.historicalStartAvg !== null &&
              analytics.historicalCurrentAvg !== null &&
              analytics.historicalDelta !== null
                ? `Inicio ${analytics.historicalStartAvg} → Hoy ${analytics.historicalCurrentAvg}`
                : 'Base inicial registrada'}
            </p>
          </div>
        </div>

        {/* 4 Pilares con delta del mes */}
        {activeMonth.avgOverall !== null && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: 'Técnica', val: activeMonth.avgTechnique, delta: activeMonth.deltaTechnique },
              { label: 'Físico', val: activeMonth.avgPhysical, delta: activeMonth.deltaPhysical },
              { label: 'Táctica', val: activeMonth.avgTactics, delta: activeMonth.deltaTactics },
              { label: 'Actitud', val: activeMonth.avgAttitude, delta: activeMonth.deltaAttitude },
            ].map((p) => (
              <div
                key={p.label}
                className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-center"
              >
                <p className="text-[10px] font-bold uppercase text-slate-400">{p.label}</p>
                <p className="text-base font-extrabold text-slate-900 mt-0.5">{p.val}</p>
                {p.delta !== null && (
                  <p
                    className={`text-[10px] font-extrabold ${
                      p.delta > 0
                        ? 'text-emerald-600'
                        : p.delta < 0
                          ? 'text-rose-600'
                          : 'text-slate-400'
                    }`}
                  >
                    {formatDelta(p.delta)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Qué trabajó este mes */}
        <div className="space-y-2 pt-1">
          <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Dumbbell className="w-3.5 h-3.5 text-emerald-600" />
            ¿Qué entrenó en {activeMonth.shortLabel}?
          </p>
          {activeMonth.workedTopics.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {activeMonth.workedTopics.map((t) => (
                <span
                  key={t.label}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
                >
                  {t.label}
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px]">
                    {t.count}x
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              {activeMonth.presentCount > 0
                ? 'Asistió a entrenamientos generales (marca etiquetas o rutinas al tomar asistencia para ver el desglose).'
                : 'Sin sesiones asistidas en este mes.'}
            </p>
          )}
        </div>

        {/* Gráfica de tendencia mes a mes (últimos 6 meses) */}
        {analytics.timeline.length >= 2 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Curva de evolución mensual (escala 1–10)
              </p>
              <span className="text-[11px] font-semibold text-slate-400">
                Últimos {analytics.timeline.length} meses
              </span>
            </div>
            <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
              {analytics.timeline.map((pt) => {
                const hPct = Math.max(12, Math.round(((pt.avgOverall || 0) / 10) * 100));
                const isSelected = pt.monthKey === selectedMonthKey;
                return (
                  <button
                    key={pt.monthKey}
                    type="button"
                    onClick={() => setSelectedMonthKey(pt.monthKey)}
                    className="flex flex-col items-center justify-end h-full gap-1 group"
                  >
                    <span
                      className={`text-[10px] font-extrabold ${
                        isSelected ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {pt.avgOverall?.toFixed(1)}
                    </span>
                    <div className="w-full max-w-9 h-16 flex items-end justify-center">
                      <div
                        style={{ height: `${hPct}%` }}
                        className={`w-full rounded-t-lg transition-all ${
                          isSelected
                            ? 'bg-emerald-600 shadow-sm'
                            : 'bg-emerald-200 group-hover:bg-emerald-400'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-bold ${
                        isSelected ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    >
                      {pt.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* BLOQUE 2: PROYECCIÓN DEPORTIVA IA (SEGÚN EDAD Y ESTADÍSTICAS) */}
      {(activeReport || (mode === 'coach' && canEdit)) && (
        <section
          className={`rounded-3xl bg-gradient-to-br ${projStyle.box} text-white p-5 border shadow-md space-y-4`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Proyección Deportiva IA · {formatMonthKeyLabel(activeReport?.month_key || selectedMonthKey)}
                </p>
                <h3 className="text-base font-extrabold leading-tight mt-0.5">
                  {activeReport
                    ? `${projStyle.emoji} ${activeReport.projection_title}`
                    : `Análisis mensual de ${playerName}`}
                </h3>
              </div>
            </div>

            {mode === 'coach' && canEdit && (
              <div className="flex items-center gap-1.5">
                {activeReport && !editingReport && (
                  <button
                    type="button"
                    onClick={() => startEditing(activeReport)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>
                )}
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerateReport}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Analizando...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {activeReport ? 'Actualizar IA' : 'Generar Resumen IA'}
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {genError && (
            <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-400/30 text-rose-200 text-xs">
              {genError}
            </div>
          )}

          {!activeReport && mode === 'coach' && (
            <p className="text-xs text-slate-300 leading-relaxed">
              Pulsa <strong>Generar Resumen IA</strong> para que DeepSeek analice la edad, stats, asistencia y sesiones trabajadas de {playerName} este mes y publique automáticamente su proyección en el Portal de Padres.
            </p>
          )}

          {activeReport && !editingReport && (
            <div className="space-y-3.5">
              <p className="text-sm text-slate-100 leading-relaxed">{activeReport.parent_summary}</p>

              {(activeReport.strengths.length > 0 || activeReport.focus_areas.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeReport.strengths.length > 0 && (
                    <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3 space-y-1.5">
                      <p className="text-[11px] font-extrabold uppercase text-emerald-300 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" /> Fortalezas detectadas
                      </p>
                      <ul className="space-y-1 text-xs text-slate-200">
                        {activeReport.strengths.map((st, i) => (
                          <li key={i}>• {st}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeReport.focus_areas.length > 0 && (
                    <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3 space-y-1.5">
                      <p className="text-[11px] font-extrabold uppercase text-amber-300 flex items-center gap-1">
                        <Target className="w-3.5 h-3.5" /> Foco para el próximo mes
                      </p>
                      <ul className="space-y-1 text-xs text-slate-200">
                        {activeReport.focus_areas.map((fa, i) => (
                          <li key={i}>• {fa}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Nota privada técnica SOLO para el entrenador */}
              {mode === 'coach' && activeReport.coach_private_note && (
                <div className="rounded-2xl bg-amber-500/15 border border-amber-400/30 p-3.5 space-y-1">
                  <p className="text-[11px] font-extrabold uppercase text-amber-300 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Lectura técnica privada (solo visible para el profesor)
                  </p>
                  <p className="text-xs text-amber-100 leading-relaxed">
                    {activeReport.coach_private_note}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Edición rápida del informe (solo coach) */}
          {activeReport && editingReport && mode === 'coach' && (
            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">
                  Título de proyección (visible para padres)
                </label>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">
                  Resumen para la familia (visible en Portal de Padres)
                </label>
                <textarea
                  rows={4}
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-amber-300">
                  Nota técnica privada (solo profesor)
                </label>
                <textarea
                  rows={2}
                  value={editPrivateNote}
                  onChange={(e) => setEditPrivateNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={handleSaveReportEdit}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1"
                >
                  {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  Guardar cambios
                </button>
                <button
                  type="button"
                  onClick={() => setEditingReport(false)}
                  className="px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancelar
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

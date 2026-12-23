'use client';

import { useState } from 'react';
import {
  Trophy,
  TrendingUp,
  CalendarDays,
  Wallet,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Check,
  MessageCircle,
  Video,
  Shirt,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import {
  calculateAge,
  formatCurrencyPEN,
  formatFullDate,
  formatShortDate,
  formatTimeShort,
  getDayLabel,
} from '@/lib/dates';
import { buildParentReceiptWhatsAppUrl } from '@/lib/whatsapp';
import {
  formatCategoryLabel,
  formatDominantFootLabel,
  formatPaymentMethodLabel,
  formatPositionLabel,
} from '@/lib/format';
import { ProgressRadarChart } from '@/components/coach/ProgressRadarChart';
import { MonthlyProgressPanel } from '@/components/shared/MonthlyProgressPanel';
import { extractSessionTopics, type PlayerSessionAttendance } from '@/lib/player-progress';
import { getSportConfig } from '@/lib/sport-config';
import type { AcademySport, EvaluationRecord, PlayerMonthlyReport, UniformStatus } from '@/types/database';

export interface PortalPlayerBundle {
  id: string;
  full_name: string;
  birth_date: string | null;
  category: string;
  position: string;
  dominant_foot: string;
  height_cm?: number | null;
  weight_kg?: number | null;
  general_goal?: string | null;
  uniform_size: string | null;
  uniform_status: UniformStatus;
  weekly_amount: number | null;
  payment_day_of_week: number | null;
  schedules: {
    id: string;
    title: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    location: string | null;
  }[];
  attendance: PlayerSessionAttendance[];
  evaluations: EvaluationRecord[];
  monthlyReports: PlayerMonthlyReport[];
  charges: {
    id: string;
    concept: string;
    period_label: string;
    due_date: string;
    amount: number;
    status: string;
  }[];
  payments: {
    id: string;
    amount: number;
    method: string;
    paid_at: string;
  }[];
}

interface PortalDashboardProps {
  academy: {
    name: string;
    coach_name: string;
    sport?: AcademySport;
    whatsapp_phone: string | null;
    yape_number: string | null;
    plin_number: string | null;
    payment_holder_name: string | null;
  };
  guardianName: string;
  todayISO: string;
  players: PortalPlayerBundle[];
}

const UNIFORM_TEXT: Record<UniformStatus, string> = {
  none: 'No solicitado',
  pending: 'Pendiente de pago',
  paid: 'Pagado (en entrega)',
  delivered: 'Entregado',
};

export function PortalDashboard({
  academy,
  guardianName,
  todayISO,
  players,
}: PortalDashboardProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [evalIndex, setEvalIndex] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const sportCfg = getSportConfig(academy.sport);

  const player = players[selectedIndex] || players[0];

  if (!player) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center max-w-md">
          <p className="font-bold text-slate-900">Aún no hay jugadores vinculados a esta familia.</p>
          <p className="text-xs text-slate-500 mt-1">Consulta con {academy.coach_name}.</p>
        </div>
      </main>
    );
  }

  const age = calculateAge(player.birth_date);
  const presentCount = player.attendance.filter((a) => a.status === 'present').length;
  const attPct =
    player.attendance.length > 0
      ? Math.round((presentCount / player.attendance.length) * 100)
      : null;

  const currentEval = player.evaluations[evalIndex] || null;
  const previousEval = player.evaluations[evalIndex + 1] || null;

  const pendingCharges = player.charges.filter(
    (c) => c.status === 'pending' || c.status === 'partial'
  );
  const totalPending = pendingCharges.reduce((s, c) => s + Number(c.amount), 0);
  const hasOverdue = pendingCharges.some((c) => c.due_date < todayISO);

  const videos = player.evaluations.filter((e) => Boolean(e.video_url));

  function handleCopy(value: string, key: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  const pillarCards = currentEval
    ? [
        {
          label: 'Técnica',
          val: currentEval.technique,
          diff: previousEval ? currentEval.technique - previousEval.technique : null,
        },
        {
          label: 'Físico',
          val: currentEval.physical,
          diff: previousEval ? currentEval.physical - previousEval.physical : null,
        },
        {
          label: 'Táctica',
          val: currentEval.tactics,
          diff: previousEval ? currentEval.tactics - previousEval.tactics : null,
        },
        {
          label: 'Actitud',
          val: currentEval.attitude,
          diff: previousEval ? currentEval.attitude - previousEval.attitude : null,
        },
      ]
    : [];

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      {/* Top Bar de Academia */}
      <header className="bg-emerald-900 text-white px-4 pt-5 pb-14">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-sm truncate">{academy.name}</p>
              <p className="text-[11px] text-emerald-200 truncate">
                Familia: {guardianName}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold bg-white/15 px-2.5 py-1 rounded-full shrink-0">
            {academy.coach_name}
          </span>
        </div>

        {/* Selector de Hijos (Gemelos / Hermanos) */}
        {players.length > 1 && (
          <div className="max-w-xl mx-auto mt-4 flex gap-2 overflow-x-auto pb-1">
            {players.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedIndex(idx);
                  setEvalIndex(0);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  selectedIndex === idx
                    ? 'bg-white text-emerald-900 shadow'
                    : 'bg-white/15 text-emerald-100 hover:bg-white/25'
                }`}
              >
                {p.full_name}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="max-w-xl mx-auto px-4 -mt-9 space-y-4">
        {/* BLOQUE 1: TARJETA DEL JUGADOR */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-md p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-sm">
              {player.full_name
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-slate-900 truncate">{player.full_name}</h1>
              <p className="text-xs text-slate-500">
                {age ? `${age} años · ` : ''}
                {formatCategoryLabel(player.category)} · {formatPositionLabel(player.position)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {sportCfg.limbLabel}: {formatDominantFootLabel(player.dominant_foot)}
                {player.height_cm ? ` · ${player.height_cm} cm` : ''}
                {player.weight_kg ? ` · ${player.weight_kg} kg` : ''}
              </p>
              {player.general_goal && (
                <p className="text-[11px] font-bold text-emerald-700 mt-0.5 truncate">
                  🎯 Objetivo: {player.general_goal}
                </p>
              )}
            </div>
          </div>

          {attPct !== null && (
            <div className="text-center bg-emerald-50 border border-emerald-100 px-3 py-2 rounded-2xl shrink-0">
              <p className="text-lg font-extrabold text-emerald-700 leading-none">{attPct}%</p>
              <p className="text-[10px] font-bold text-emerald-600 uppercase mt-1">Asistencia</p>
            </div>
          )}
        </section>

        {/* BLOQUE 1B: RESUMEN MENSUAL Y PROYECCIÓN DEPORTIVA IA */}
        <MonthlyProgressPanel
          key={player.id}
          mode="parent"
          playerId={player.id}
          playerName={player.full_name}
          todayISO={todayISO}
          evaluations={player.evaluations}
          attendance={player.attendance}
          reports={player.monthlyReports}
        />

        {/* BLOQUE 2: PROGRESO DEPORTIVO (GRÁFICO RADAR + EVOLUCIÓN) */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Progreso Deportivo</h2>
                <p className="text-[11px] text-slate-500">
                  {currentEval
                    ? `Reporte del ${formatFullDate(currentEval.evaluated_at)}`
                    : 'Próximamente primer reporte quincenal'}
                </p>
              </div>
            </div>

            {player.evaluations.length > 1 && (
              <select
                value={evalIndex}
                onChange={(e) => setEvalIndex(Number(e.target.value))}
                className="text-xs font-semibold border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 text-slate-700"
              >
                {player.evaluations.map((ev, idx) => (
                  <option key={ev.id} value={idx}>
                    {formatShortDate(ev.evaluated_at)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {currentEval ? (
            <>
              <ProgressRadarChart
                current={currentEval}
                previous={previousEval}
                currentLabel={formatShortDate(currentEval.evaluated_at)}
                previousLabel={previousEval ? formatShortDate(previousEval.evaluated_at) : undefined}
              />

              <div className="grid grid-cols-4 gap-2">
                {pillarCards.map((pc) => (
                  <div
                    key={pc.label}
                    className="rounded-2xl bg-slate-50 border border-slate-100 p-2.5 text-center"
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-400">{pc.label}</p>
                    <p className="text-lg font-extrabold text-slate-900 mt-0.5">{pc.val}</p>
                    {pc.diff !== null && (
                      <p
                        className={`text-[10px] font-bold ${
                          pc.diff > 0
                            ? 'text-emerald-600'
                            : pc.diff < 0
                            ? 'text-amber-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {pc.diff > 0 ? `+${pc.diff} ↑` : pc.diff < 0 ? `${pc.diff} ↓` : '= Igual'}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {currentEval.coach_note && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                  <p className="text-[11px] font-bold uppercase text-emerald-700 mb-1">
                    Comentario de {academy.coach_name}
                  </p>
                  <p className="text-sm text-slate-800 leading-relaxed">{currentEval.coach_note}</p>
                </div>
              )}
            </>
          ) : (
            <div className="py-6 text-center text-xs text-slate-500">
              El entrenador registrará el primer reporte de progreso en la próxima evaluación quincenal.
            </div>
          )}
        </section>

        {/* BLOQUE 3: VIDEOS / MOMENTOS */}
        {videos.length > 0 && (
          <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Video className="w-4 h-4 text-emerald-600" />
              Videos de Entrenamiento
            </h2>
            <div className="space-y-2">
              {videos.map((v) => (
                <a
                  key={v.id}
                  href={v.video_url!}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {v.video_title || 'Video de entrenamiento'}
                    </p>
                    <p className="text-xs text-slate-500">{formatFullDate(v.evaluated_at)}</p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-emerald-600 shrink-0" />
                </a>
              ))}
            </div>
          </section>
        )}

        {/* BLOQUE 4: HORARIO Y ASISTENCIA */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-3.5">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-sky-600" />
            Horario y Asistencias
          </h2>

          {player.schedules.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {player.schedules.map((s) => (
                <div
                  key={s.id}
                  className="px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-100 text-xs font-semibold text-sky-900"
                >
                  {getDayLabel(s.day_of_week)} · {formatTimeShort(s.start_time)}–
                  {formatTimeShort(s.end_time)}
                  {s.location ? ` (${s.location})` : ''}
                </div>
              ))}
            </div>
          )}

          {player.attendance.length === 0 ? (
            <p className="text-xs text-slate-500">Sin asistencias registradas todavía.</p>
          ) : (
            <div className="space-y-2">
              {player.attendance.slice(0, 8).map((a) => {
                const topics = extractSessionTopics(a);
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 py-2 border-b border-slate-100 last:border-0 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800">{a.title}</p>
                      <p className="text-slate-400">{formatFullDate(a.session_date)}</p>
                      {topics.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {topics.map((t) => (
                            <span
                              key={t}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {a.status === 'present' ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Asistió
                      </span>
                    ) : a.status === 'absent' ? (
                      <span className="inline-flex items-center gap-1 font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg shrink-0">
                        <XCircle className="w-3.5 h-3.5" /> Faltó
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg shrink-0">
                        <Clock className="w-3.5 h-3.5" /> Justif.
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* BLOQUE 5: PAGOS, UNIFORME Y CAJA DE PAGO FÁCIL (YAPE/PLIN) */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-600" />
              Pagos y Uniforme
            </h2>
            {player.payment_day_of_week && (
              <span className="text-[11px] font-semibold text-slate-500">
                Pago cada {getDayLabel(player.payment_day_of_week)}
              </span>
            )}
          </div>

          {/* Estado general */}
          {pendingCharges.length === 0 ? (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-emerald-900">¡Pagos al día!</p>
                <p className="text-xs text-emerald-700">No tienes semanas ni cobros pendientes.</p>
              </div>
            </div>
          ) : (
            <div
              className={`p-3.5 rounded-2xl border space-y-2 ${
                hasOverdue
                  ? 'bg-red-50 border-red-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <p
                  className={`text-xs font-extrabold uppercase flex items-center gap-1.5 ${
                    hasOverdue ? 'text-red-700' : 'text-amber-800'
                  }`}
                >
                  <AlertCircle className="w-4 h-4" />
                  Pago pendiente
                </p>
                <p className="text-base font-extrabold text-slate-900">
                  {formatCurrencyPEN(totalPending)}
                </p>
              </div>
              <div className="space-y-1">
                {pendingCharges.map((ch) => (
                  <div key={ch.id} className="flex justify-between text-xs text-slate-700">
                    <span>
                      {ch.period_label} (vence {formatShortDate(ch.due_date)})
                    </span>
                    <span className="font-bold">{formatCurrencyPEN(ch.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Uniforme */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
            <span className="font-semibold text-slate-600 inline-flex items-center gap-1.5">
              <Shirt className="w-4 h-4 text-slate-400" />
              Uniforme {player.uniform_size ? `(Talla ${player.uniform_size})` : ''}
            </span>
            <span className="font-bold text-slate-900">{UNIFORM_TEXT[player.uniform_status]}</span>
          </div>

          {/* Caja de Pago Fácil (Yape / Plin) */}
          {(academy.yape_number || academy.plin_number) && (
            <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Datos para Yape / Plin
              </p>
              <div className="space-y-2">
                {academy.yape_number && (
                  <div className="flex items-center justify-between gap-2 bg-white/10 rounded-xl px-3 py-2">
                    <div>
                      <p className="text-[10px] text-slate-300 uppercase font-bold">Yape</p>
                      <p className="text-sm font-extrabold">{academy.yape_number}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(academy.yape_number!, 'yape')}
                      className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1"
                    >
                      {copiedKey === 'yape' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'yape' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                )}

                {academy.plin_number && academy.plin_number !== academy.yape_number && (
                  <div className="flex items-center justify-between gap-2 bg-white/10 rounded-xl px-3 py-2">
                    <div>
                      <p className="text-[10px] text-slate-300 uppercase font-bold">Plin</p>
                      <p className="text-sm font-extrabold">{academy.plin_number}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(academy.plin_number!, 'plin')}
                      className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1"
                    >
                      {copiedKey === 'plin' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'plin' ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                )}
              </div>

              {academy.payment_holder_name && (
                <p className="text-[11px] text-slate-300">
                  Titular: <strong>{academy.payment_holder_name}</strong>
                </p>
              )}

              {academy.whatsapp_phone && (
                <a
                  href={buildParentReceiptWhatsAppUrl({
                    coachPhone: academy.whatsapp_phone,
                    playerName: player.full_name,
                    periodLabel: pendingCharges[0]?.period_label,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar comprobante por WhatsApp al profe
                </a>
              )}
            </div>
          )}

          {/* Historial de pagos confirmados */}
          {player.payments.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-[11px] font-bold uppercase text-slate-400">Pagos confirmados</p>
              {player.payments.slice(0, 5).map((pay) => (
                <div
                  key={pay.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"
                >
                  <span className="text-slate-600">
                    {formatFullDate(pay.paid_at)} ·{' '}
                    <span className="font-bold">{formatPaymentMethodLabel(pay.method)}</span>
                  </span>
                  <span className="font-bold text-emerald-700">
                    {formatCurrencyPEN(pay.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="text-center pt-2 pb-4">
          <p className="text-[11px] text-slate-400">
            Reporte deportivo generado con <strong className="text-slate-600">AKdemypro</strong>
          </p>
        </footer>
      </div>
    </main>
  );
}

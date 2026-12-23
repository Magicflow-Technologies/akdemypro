'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  MessageCircle,
  Wallet,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  Copy,
  Check,
  Shirt,
  Video,
  Plus,
  Pencil,
  X,
  Loader2,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  calculateAge,
  formatCurrencyPEN,
  formatFullDate,
  formatTimeShort,
  getDayLabel,
} from '@/lib/dates';
import { getAppBaseUrl } from '@/lib/supabase/config';
import { buildPaymentReminderWhatsAppUrl, buildWelcomeWhatsAppUrl } from '@/lib/whatsapp';
import {
  formatBillingCycleLabel,
  formatCategoryLabel,
  formatDominantFootLabel,
  formatModalityLabel,
  formatPaymentMethodLabel,
  formatPositionLabel,
  PLAYER_GOAL_PRESETS,
} from '@/lib/format';
import { ProgressRadarChart } from '@/components/coach/ProgressRadarChart';
import { MonthlyProgressPanel } from '@/components/shared/MonthlyProgressPanel';
import { RegisterPaymentModal, type ChargeToPay } from '@/components/coach/RegisterPaymentModal';
import { EvaluationModal } from '@/components/coach/EvaluationModal';
import { extractSessionTopics, type PlayerSessionAttendance } from '@/lib/player-progress';
import {
  canAccessPaymentsTab,
  type MemberPermissions,
} from '@/lib/permissions';
import type {
  Academy,
  Player,
  Guardian,
  Enrollment,
  PaymentCharge,
  PaymentRecord,
  EvaluationRecord,
  PlayerMonthlyReport,
  UniformStatus,
  PlayerCategory,
  DominantFoot,
  Modality,
} from '@/types/database';

interface PlayerDetailClientProps {
  academy: Academy;
  permissions: MemberPermissions;
  todayISO: string;
  player: Player;
  guardian: Guardian | null;
  enrollment: Enrollment | null;
  attendance: PlayerSessionAttendance[];
  charges: PaymentCharge[];
  payments: PaymentRecord[];
  evaluations: EvaluationRecord[];
  monthlyReports: PlayerMonthlyReport[];
  schedules: {
    id: string;
    title: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    modality: string;
  }[];
}

type SubTab = 'resumen' | 'asistencia' | 'pagos' | 'progreso';

const UNIFORM_LABELS: Record<UniformStatus, string> = {
  none: 'No pedido',
  pending: 'Pendiente de pago',
  paid: 'Pagado (por entregar)',
  delivered: 'Entregado',
};

export function PlayerDetailClient({
  academy,
  permissions,
  todayISO,
  player,
  guardian,
  enrollment,
  attendance,
  charges,
  payments,
  evaluations,
  monthlyReports,
  schedules,
}: PlayerDetailClientProps) {
  const showPaymentsTab = canAccessPaymentsTab(permissions);
  const router = useRouter();
  const [tab, setTab] = useState<SubTab>('resumen');
  const [payingCharge, setPayingCharge] = useState<ChargeToPay | null>(null);
  const [showEvalModal, setShowEvalModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [updatingUniform, setUpdatingUniform] = useState(false);

  // Estado modal Editar Ficha (para que el profe actualice posición, pierna hábil, plan, etc.)
  const [editName, setEditName] = useState(player.full_name);
  const [editCategory, setEditCategory] = useState<PlayerCategory>(player.category);
  const [editPosition, setEditPosition] = useState(player.position || 'Por definir');
  const [editFoot, setEditFoot] = useState<DominantFoot>(player.dominant_foot || 'por_definir');
  const [editHeightCm, setEditHeightCm] = useState(
    player.height_cm != null ? String(player.height_cm) : ''
  );
  const [editWeightKg, setEditWeightKg] = useState(
    player.weight_kg != null ? String(player.weight_kg) : ''
  );
  const [editGeneralGoal, setEditGeneralGoal] = useState(player.general_goal || '');
  const [editUniformSize, setEditUniformSize] = useState(player.uniform_size || '');
  const [editModality, setEditModality] = useState<Modality>(enrollment?.modality || 'group');
  const [editBillingCycle, setEditBillingCycle] = useState<'weekly' | 'biweekly' | 'monthly'>(
    enrollment?.billing_cycle === 'monthly'
      ? 'monthly'
      : enrollment?.billing_cycle === 'biweekly'
        ? 'biweekly'
        : 'weekly'
  );
  const [editAmount, setEditAmount] = useState(
    String(enrollment?.amount ?? academy.default_weekly_fee ?? 50)
  );
  const [editPayDay, setEditPayDay] = useState<number>(enrollment?.payment_day_of_week || 1);
  const [editPayDayOfMonth, setEditPayDayOfMonth] = useState<number>(
    enrollment?.payment_day_of_month || 1
  );
  const [savingEdit, setSavingEdit] = useState(false);

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSavingEdit(true);
    await fetch(`/api/coach/players/${player.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: editName,
        category: editCategory,
        position: editPosition,
        dominant_foot: editFoot,
        height_cm: editHeightCm,
        weight_kg: editWeightKg,
        general_goal: editGeneralGoal,
        uniform_size: editUniformSize,
        enrollment_id: enrollment?.id || null,
        modality: editModality,
        billing_cycle: editBillingCycle,
        amount: Number(editAmount),
        payment_day_of_week: editPayDay,
        payment_day_of_month: editPayDayOfMonth,
      }),
    });
    setSavingEdit(false);
    setShowEditModal(false);
    router.refresh();
  }

  const age = calculateAge(player.birth_date);
  const portalUrl = guardian ? `${getAppBaseUrl()}/portal/${guardian.portal_token}` : '';

  const presentTotal = attendance.filter((a) => a.status === 'present').length;
  const attendancePct =
    attendance.length > 0 ? Math.round((presentTotal / attendance.length) * 100) : null;

  const latestEval = evaluations[0] || null;
  const previousEval = evaluations[1] || null;

  async function handleUniformStatusChange(nextStatus: UniformStatus) {
    setUpdatingUniform(true);
    await fetch(`/api/coach/players/${player.id}/uniform`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uniform_status: nextStatus,
        enrollment_id: enrollment?.id || null,
      }),
    });
    setUpdatingUniform(false);
    router.refresh();
  }

  function copyPortalLink() {
    if (!portalUrl) return;
    navigator.clipboard.writeText(portalUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/alumnos"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold text-slate-900 truncate">{player.full_name}</h1>
            <p className="text-xs text-slate-500">
              {age ? `${age} años · ` : ''}
              {formatCategoryLabel(player.category)} · {formatPositionLabel(player.position)} · Pierna:{' '}
              {formatDominantFootLabel(player.dominant_foot)}
              {player.height_cm ? ` · ${player.height_cm} cm` : ''}
              {player.weight_kg ? ` · ${player.weight_kg} kg` : ''}
            </p>
            {player.general_goal && (
              <p className="text-xs font-bold text-emerald-700 mt-0.5">
                🎯 Objetivo: {player.general_goal}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold"
          >
            <Pencil className="w-3.5 h-3.5" />
            Editar
          </button>
          <button
            type="button"
            onClick={() => setShowEvalModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Evaluar
          </button>
        </div>
      </div>

      {/* Sub-pestañas */}
      <div
        className={`grid bg-white p-1 rounded-2xl border border-slate-200 ${
          (
            [
              { key: 'resumen', show: true },
              { key: 'asistencia', show: permissions.manage_attendance },
              { key: 'pagos', show: showPaymentsTab },
              { key: 'progreso', show: true },
            ].filter((x) => x.show).length === 2
              ? 'grid-cols-2'
              : [
                  { key: 'resumen', show: true },
                  { key: 'asistencia', show: permissions.manage_attendance },
                  { key: 'pagos', show: showPaymentsTab },
                  { key: 'progreso', show: true },
                ].filter((x) => x.show).length === 3
              ? 'grid-cols-3'
              : 'grid-cols-4'
          )
        }`}
      >
        {(
          [
            { key: 'resumen', label: 'Resumen', show: true },
            { key: 'asistencia', label: 'Asistencia', show: permissions.manage_attendance },
            { key: 'pagos', label: 'Pagos', show: showPaymentsTab },
            { key: 'progreso', label: 'Progreso', show: true },
          ] as { key: SubTab; label: string; show: boolean }[]
        )
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`py-2.5 text-[11px] sm:text-xs font-bold rounded-xl transition ${
                tab === t.key ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {/* TAB 1: RESUMEN */}
      {tab === 'resumen' && (
        <div className="space-y-4">
          {/* Tarjeta Portal Familiar */}
          {guardian && (
            <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 text-white rounded-3xl p-5 space-y-3 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                    Portal Web para Padres
                  </p>
                  <p className="text-base font-bold mt-0.5">{guardian.full_name}</p>
                  <p className="text-xs text-emerald-100">
                    WhatsApp: {guardian.whatsapp_phone} · PIN de acceso:{' '}
                    <strong className="bg-white/20 px-2 py-0.5 rounded-md">
                      {guardian.portal_pin}
                    </strong>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={buildWelcomeWhatsAppUrl({
                    guardianPhone: guardian.whatsapp_phone,
                    guardianName: guardian.full_name,
                    playerNames: [player.full_name],
                    academyName: academy.name,
                    portalUrl,
                    pin: guardian.portal_pin,
                    paymentDayOfWeek: enrollment?.payment_day_of_week,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-emerald-800 text-xs font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Enviar portal por WhatsApp
                </a>
                <button
                  type="button"
                  onClick={copyPortalLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copiado' : 'Copiar link'}
                </button>
                <a
                  href={portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Ver como padre
                </a>
              </div>
            </div>
          )}

          {/* Plan + Uniforme + Horario */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2">
              <p className="text-xs font-bold uppercase text-slate-400">
                Plan {formatBillingCycleLabel(enrollment?.billing_cycle)}
              </p>
              {enrollment ? (
                <>
                  {permissions.view_fees && (
                    <p className="text-2xl font-extrabold text-slate-900">
                      {formatCurrencyPEN(enrollment.amount)}
                      <span className="text-xs font-medium text-slate-400">
                        {enrollment.billing_cycle === 'monthly'
                          ? ' / mes'
                          : enrollment.billing_cycle === 'biweekly'
                            ? ' / quincena'
                            : ' / semana'}
                      </span>
                    </p>
                  )}
                  <p className="text-xs text-slate-600">
                    Modalidad: <strong>{formatModalityLabel(enrollment.modality)}</strong>
                  </p>
                  {(permissions.view_fees || permissions.view_debts) && (
                    <p className="text-xs text-slate-600">
                      Pago acordado:{' '}
                      <strong>
                        {enrollment.billing_cycle === 'monthly'
                          ? `Día ${enrollment.payment_day_of_month || 1} de cada mes`
                          : enrollment.billing_cycle === 'biweekly'
                            ? 'Día 1 y 16 de cada mes'
                            : getDayLabel(enrollment.payment_day_of_week)}
                      </strong>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500">Sin plan activo</p>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Shirt className="w-3.5 h-3.5" /> Uniforme
                </p>
                {player.uniform_size && (
                  <span className="text-xs font-bold bg-slate-100 px-2 py-0.5 rounded-lg">
                    Talla {player.uniform_size}
                  </span>
                )}
              </div>
              <select
                disabled={updatingUniform}
                value={player.uniform_status}
                onChange={(e) => handleUniformStatusChange(e.target.value as UniformStatus)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
              >
                {(Object.keys(UNIFORM_LABELS) as UniformStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {UNIFORM_LABELS[st]}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400">
                Si seleccionas &quot;Pendiente de pago&quot;, se crea automáticamente el cobro de uniforme en caja.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5">
            <p className="text-xs font-bold uppercase text-slate-400">Horarios asignados</p>
            {schedules.length === 0 ? (
              <p className="text-xs text-slate-500">
                Sin horario fijo asignado aún. Puedes asignarlo desde la pestaña Horario.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {schedules.map((s) => (
                  <span
                    key={s.id}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                  >
                    {getDayLabel(s.day_of_week)} {formatTimeShort(s.start_time)}–
                    {formatTimeShort(s.end_time)} · {s.title}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ASISTENCIA */}
      {tab === 'asistencia' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Historial de Asistencia</h2>
              <p className="text-xs text-slate-500">
                {attendancePct !== null
                  ? `${attendancePct}% de asistencia (${presentTotal} de ${attendance.length} sesiones)`
                  : 'Sin asistencias registradas aún'}
              </p>
            </div>
            <Link
              href="/asistencia"
              className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold"
            >
              Tomar lista
            </Link>
          </div>
          {attendance.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Aún no hay sesiones registradas para este jugador.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {attendance.map((a) => {
                const topics = extractSessionTopics(a);
                return (
                  <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                      <p className="text-xs text-slate-500">
                        {formatFullDate(a.session_date)}
                        {a.note ? ` · ${a.note}` : ''}
                      </p>
                      {topics.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {topics.map((t) => (
                            <span
                              key={t}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {a.status === 'present' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Asistió
                      </span>
                    ) : a.status === 'absent' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 bg-red-50 px-2.5 py-1 rounded-lg shrink-0">
                        <XCircle className="w-3.5 h-3.5" /> Faltó
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg shrink-0">
                        <Clock className="w-3.5 h-3.5" /> Justif.
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PAGOS */}
      {tab === 'pagos' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Cobros Semanales y Uniforme</h2>
              <button
                type="button"
                onClick={() =>
                  setPayingCharge({
                    id: null,
                    playerId: player.id,
                    playerName: player.full_name,
                    guardianId: guardian?.id || null,
                    concept: 'weekly_pack',
                    periodLabel: 'Pago adelantado / manual',
                    amount: enrollment?.amount || academy.default_weekly_fee || 50,
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Registrar Pago
              </button>
            </div>
            {charges.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">Sin cobros generados.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {charges.map((ch) => (
                  <div
                    key={ch.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{ch.period_label}</p>
                      <p className="text-xs text-slate-500">
                        Vence: {formatFullDate(ch.due_date)} ·{' '}
                        <strong>{formatCurrencyPEN(ch.amount)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {ch.status === 'paid' ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                          Pagado
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPayingCharge({
                                id: ch.id,
                                playerId: player.id,
                                playerName: player.full_name,
                                guardianId: guardian?.id || null,
                                concept: ch.concept,
                                periodLabel: ch.period_label,
                                amount: Number(ch.amount),
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                          >
                            <Wallet className="w-3.5 h-3.5" /> Cobrar
                          </button>
                          {guardian && (
                            <a
                              href={buildPaymentReminderWhatsAppUrl({
                                guardianPhone: guardian.whatsapp_phone,
                                guardianName: guardian.full_name,
                                playerName: player.full_name,
                                periodLabel: ch.period_label,
                                amount: Number(ch.amount),
                                yapeNumber: academy.yape_number,
                                plinNumber: academy.plin_number,
                                holderName: academy.payment_holder_name,
                              })}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> Recordar
                            </a>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {payments.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase text-slate-400">Pagos recibidos</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <div key={pay.id} className="px-5 py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {formatCurrencyPEN(pay.amount)}{' '}
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md ml-1">
                          {formatPaymentMethodLabel(pay.method)}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatFullDate(pay.paid_at)}
                        {pay.notes ? ` · ${pay.notes}` : ''}
                      </p>
                    </div>
                    {pay.receipt_url && (
                      <a
                        href={pay.receipt_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-emerald-600 hover:underline"
                      >
                        Ver voucher
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PROGRESO MENSUAL, PROYECCIÓN IA Y EVALUACIONES */}
      {tab === 'progreso' && (
        <div className="space-y-4">
          <MonthlyProgressPanel
            mode="coach"
            playerId={player.id}
            playerName={player.full_name}
            todayISO={todayISO}
            evaluations={evaluations}
            attendance={attendance}
            reports={monthlyReports}
            canEdit={permissions.manage_sports}
          />

          {latestEval ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Última Evaluación ({formatFullDate(latestEval.evaluated_at)})
                  </h2>
                  <p className="text-xs text-slate-500">
                    {previousEval
                      ? `Comparado con ${formatFullDate(previousEval.evaluated_at)}`
                      : 'Primera evaluación registrada'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEvalModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold"
                >
                  + Nueva Quincena
                </button>
              </div>

              <ProgressRadarChart
                current={latestEval}
                previous={previousEval}
                currentLabel={formatFullDate(latestEval.evaluated_at)}
                previousLabel={previousEval ? formatFullDate(previousEval.evaluated_at) : undefined}
              />

              {latestEval.coach_note && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                  <span className="text-xs font-bold uppercase text-slate-400 block mb-1">
                    Comentario del profe
                  </span>
                  {latestEval.coach_note}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-violet-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">Sin evaluaciones quincenales aún</p>
              <button
                type="button"
                onClick={() => setShowEvalModal(true)}
                className="px-4 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-bold"
              >
                + Registrar primera evaluación (1 min)
              </button>
            </div>
          )}

          {evaluations.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase text-slate-400">
                  Historial ({evaluations.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {evaluations.map((ev) => (
                  <div key={ev.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        {formatFullDate(ev.evaluated_at)}
                      </span>
                      <div className="flex gap-1.5 text-[11px] font-bold">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                          Téc {ev.technique}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700">
                          Fís {ev.physical}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                          Tác {ev.tactics}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-violet-50 text-violet-700">
                          Act {ev.attitude}
                        </span>
                      </div>
                    </div>
                    {ev.coach_note && <p className="text-xs text-slate-600">{ev.coach_note}</p>}
                    {ev.video_url && (
                      <a
                        href={ev.video_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:underline"
                      >
                        <Video className="w-3.5 h-3.5" />
                        {ev.video_title || 'Ver video del entrenamiento'}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {payingCharge && (
        <RegisterPaymentModal
          academyId={academy.id}
          charges={[payingCharge]}
          onClose={() => setPayingCharge(null)}
          onSuccess={() => {
            setPayingCharge(null);
            router.refresh();
          }}
        />
      )}

      {showEvalModal && (
        <EvaluationModal
          academyId={academy.id}
          playerId={player.id}
          playerName={player.full_name}
          guardian={guardian}
          lastEvaluation={latestEval}
          onClose={() => setShowEvalModal(false)}
          onSaved={() => router.refresh()}
        />
      )}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Editar Ficha del Jugador</h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nombre completo</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Posición natural</label>
                  <select
                    value={editPosition}
                    onChange={(e) => setEditPosition(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Por definir">Por definir</option>
                    <option value="General">General / Polifuncional</option>
                    <option value="Arquero">Arquero</option>
                    <option value="Defensa">Defensa</option>
                    <option value="Mediocampista">Mediocampista</option>
                    <option value="Extremo">Extremo</option>
                    <option value="Delantero">Delantero</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Pierna hábil</label>
                  <select
                    value={editFoot}
                    onChange={(e) => setEditFoot(e.target.value as DominantFoot)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="por_definir">Por definir</option>
                    <option value="derecho">Derecho</option>
                    <option value="izquierdo">Izquierdo</option>
                    <option value="ambidiestro">Ambidiestro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Estatura (cm)</label>
                  <input
                    type="number"
                    min="60"
                    max="230"
                    step="0.5"
                    value={editHeightCm}
                    onChange={(e) => setEditHeightCm(e.target.value)}
                    placeholder="Ej. 155"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Peso (kg)</label>
                  <input
                    type="number"
                    min="15"
                    max="150"
                    step="0.5"
                    value={editWeightKg}
                    onChange={(e) => setEditWeightKg(e.target.value)}
                    placeholder="Ej. 48"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Categoría</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as PlayerCategory)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="nino">Niño</option>
                    <option value="adolescente">Adolescente</option>
                    <option value="adulto">Adulto</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Talla uniforme</label>
                  <input
                    value={editUniformSize}
                    onChange={(e) => setEditUniformSize(e.target.value)}
                    placeholder="Ej. 10, 12, S, M"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Objetivo general</label>
                <input
                  value={editGeneralGoal}
                  onChange={(e) => setEditGeneralGoal(e.target.value)}
                  placeholder="Ej. Mantenerme en forma, Copa Perú, fútbol profesional..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <div className="flex flex-wrap gap-1">
                  {PLAYER_GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEditGeneralGoal(preset)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${
                        editGeneralGoal === preset
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {enrollment && (
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Modalidad</label>
                    <select
                      value={editModality}
                      onChange={(e) => setEditModality(e.target.value as Modality)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="group">Grupal</option>
                      <option value="private">Personalizado (1 a 1)</option>
                      <option value="both">Grupal + 1 a 1</option>
                    </select>
                  </div>
                  {(permissions.view_fees || permissions.view_debts) && (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Frecuencia</label>
                      <select
                        value={editBillingCycle}
                        onChange={(e) =>
                          setEditBillingCycle(
                            e.target.value as 'weekly' | 'biweekly' | 'monthly'
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
                      >
                        <option value="weekly">Semanal</option>
                        <option value="biweekly">Quincenal</option>
                        <option value="monthly">Mensual</option>
                      </select>
                    </div>
                  )}
                  {permissions.view_fees && (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        {editBillingCycle === 'monthly'
                          ? 'Mensualidad (S/)'
                          : editBillingCycle === 'biweekly'
                            ? 'Quincena (S/)'
                            : 'Semanal (S/)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                      />
                    </div>
                  )}
                  {(permissions.view_fees || permissions.view_debts) && (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        {editBillingCycle === 'monthly'
                          ? 'Día del mes'
                          : editBillingCycle === 'biweekly'
                            ? 'Corte'
                            : 'Día pago'}
                      </label>
                      {editBillingCycle === 'monthly' ? (
                        <select
                          value={editPayDayOfMonth}
                          onChange={(e) => setEditPayDayOfMonth(Number(e.target.value))}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                            <option key={d} value={d}>
                              Día {d}
                            </option>
                          ))}
                        </select>
                      ) : editBillingCycle === 'biweekly' ? (
                        <div className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
                          1 y 16
                        </div>
                      ) : (
                        <select
                          value={editPayDay}
                          onChange={(e) => setEditPayDay(Number(e.target.value))}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d.value} value={d.value}>
                              {d.short}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={savingEdit}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar cambios'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

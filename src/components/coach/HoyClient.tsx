'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  MessageCircle,
  Wallet,
  Clock,
  CheckCircle2,
  ClipboardCheck,
  Sparkles,
  ChevronRight,
  Users,
  Plus,
  Send,
  UserCog,
  X,
} from 'lucide-react';
import { ShareRegistrationModal } from '@/components/coach/ShareRegistrationModal';
import { TeamManagerSection } from '@/components/coach/TeamManagerSection';
import { formatCurrencyPEN, formatFullDate, formatTimeShort, getDayLabel } from '@/lib/dates';
import { buildPaymentReminderWhatsAppUrl } from '@/lib/whatsapp';
import { RegisterPaymentModal, type ChargeToPay } from '@/components/coach/RegisterPaymentModal';
import { EvaluationModal } from '@/components/coach/EvaluationModal';
import type { Academy, EvaluationRecord } from '@/types/database';
import { canManageTeam, type MemberPermissions } from '@/lib/permissions';

export interface HoyAlertItem {
  chargeId: string;
  playerId: string;
  playerName: string;
  concept: 'weekly_pack' | 'uniform' | 'other';
  periodLabel: string;
  dueDate: string;
  daysOverdue: number;
  amount: number;
  guardian: {
    id: string;
    full_name: string;
    whatsapp_phone: string;
    portal_token: string;
  } | null;
}

export interface HoyScheduleItem {
  id: string;
  title: string;
  modality: 'group' | 'private';
  startTime: string;
  endTime: string;
  location: string | null;
  playerCount: number;
  attendanceTaken: boolean;
  sessionId: string | null;
}

export interface PendingEvalPlayer {
  playerId: string;
  playerName: string;
  lastEvaluatedAt: string | null;
  lastEvaluation: EvaluationRecord | null;
  guardian: {
    id: string;
    full_name: string;
    whatsapp_phone: string;
    portal_token: string;
  } | null;
}

interface HoyClientProps {
  academy: Academy;
  coachDisplayName: string;
  permissions: MemberPermissions;
  todayISO: string;
  todayDow: number;
  alerts: HoyAlertItem[];
  todaySchedules: HoyScheduleItem[];
  totalActivePlayers: number;
  evaluatedRecentlyCount: number;
  pendingEvals: PendingEvalPlayer[];
}

export function HoyClient({
  academy,
  coachDisplayName,
  permissions,
  todayISO,
  todayDow,
  alerts,
  todaySchedules,
  totalActivePlayers,
  evaluatedRecentlyCount,
  pendingEvals,
}: HoyClientProps) {
  const router = useRouter();
  const [payingCharge, setPayingCharge] = useState<ChargeToPay | null>(null);
  const [evalTarget, setEvalTarget] = useState<PendingEvalPlayer | null>(null);
  const [showPendingEvals, setShowPendingEvals] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);

  const canManageProfes = canManageTeam(permissions);
  const showFinanceAlerts = permissions.view_debts || permissions.register_payments;
  const overdueCount = alerts.filter((a) => a.daysOverdue > 0).length;
  const dueTodayCount = alerts.filter((a) => a.daysOverdue === 0).length;
  const totalPendingAmount = alerts.reduce((s, a) => s + a.amount, 0);

  return (
    <div className="space-y-6">
      {/* Saludo superior */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            {getDayLabel(todayDow)}, {formatFullDate(todayISO)}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            Hola, {coachDisplayName}
          </h1>
        </div>
        {(permissions.manage_sports || canManageProfes) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canManageProfes && (
              <button
                type="button"
                onClick={() => setShowTeamModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition"
              >
                <UserCog className="w-4 h-4 text-emerald-400" />
                <span>Profesores</span>
              </button>
            )}
            {permissions.manage_sports && (
              <>
                <button
                  type="button"
                  onClick={() => setShowShareModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-xs transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Enviar registro</span>
                  <span className="sm:hidden">Registro</span>
                </button>
                <Link
                  href="/alumnos?nuevo=1"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  Alumno
                </Link>
              </>
            )}
          </div>
        )}
      </div>

      {/* Estado inicial si aún no hay alumnos */}
      {totalActivePlayers === 0 && (
        <div className="rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white p-6 shadow-lg space-y-3">
          <h2 className="text-lg font-bold">¡Bienvenido a {academy.name}!</h2>
          <p className="text-sm text-emerald-100">
            Registra a tus primeros alumnos o carga datos de ejemplo desde Mi Academia para probar todo en 1 minuto.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              href="/alumnos?nuevo=1"
              className="px-4 py-2.5 rounded-xl bg-white text-emerald-800 font-bold text-xs"
            >
              + Registrar mi primer alumno
            </Link>
            <Link
              href="/academia"
              className="px-4 py-2.5 rounded-xl bg-emerald-500/30 border border-emerald-300/40 text-white font-semibold text-xs"
            >
              Configurar Mi Academia o cargar demo
            </Link>
          </div>
        </div>
      )}

      {/* BLOQUE 1: ALERTAS DE COBROS (Solo si tiene permiso de deudas o cobros) */}
      {showFinanceAlerts && (
      <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                alerts.length > 0 ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {alerts.length > 0 ? (
                <AlertCircle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Alertas de Cobro</h2>
              <p className="text-xs text-slate-500">
                {alerts.length === 0
                  ? '¡Todo al día! No hay pagos pendientes hoy.'
                  : `${overdueCount > 0 ? `${overdueCount} atrasado(s)` : ''}${
                      overdueCount > 0 && dueTodayCount > 0 ? ' · ' : ''
                    }${dueTodayCount > 0 ? `${dueTodayCount} vence(n) hoy` : ''} · Total ${formatCurrencyPEN(
                      totalPendingAmount
                    )}`}
              </p>
            </div>
          </div>
          <Link
            href="/pagos"
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-0.5 shrink-0"
          >
            Ver caja
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {alerts.length > 0 && (
          <div className="divide-y divide-slate-100">
            {alerts.slice(0, 8).map((item) => {
              const isOverdue = item.daysOverdue > 0;
              const waUrl = item.guardian
                ? buildPaymentReminderWhatsAppUrl({
                    guardianPhone: item.guardian.whatsapp_phone,
                    guardianName: item.guardian.full_name,
                    playerName: item.playerName,
                    periodLabel: item.periodLabel,
                    amount: item.amount,
                    yapeNumber: academy.yape_number,
                    plinNumber: academy.plin_number,
                    holderName: academy.payment_holder_name,
                  })
                : null;

              return (
                <div
                  key={item.chargeId}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/alumnos/${item.playerId}`}
                        className="font-bold text-sm text-slate-900 hover:text-emerald-700 truncate"
                      >
                        {item.playerName}
                      </Link>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isOverdue
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isOverdue ? `Atrasado ${item.daysOverdue}d` : 'Vence hoy'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.periodLabel} · <strong className="text-slate-800">{formatCurrencyPEN(item.amount)}</strong>
                      {item.guardian ? ` · ${item.guardian.full_name}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {permissions.register_payments && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayingCharge({
                            id: item.chargeId,
                            playerId: item.playerId,
                            playerName: item.playerName,
                            guardianId: item.guardian?.id || null,
                            concept: item.concept,
                            periodLabel: item.periodLabel,
                            amount: item.amount,
                          })
                        }
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        Cobrar
                      </button>
                    )}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* BLOQUE 2: MIS CLASES DE HOY */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Mis Clases de Hoy</h2>
              <p className="text-xs text-slate-500">
                {todaySchedules.length === 0
                  ? 'No hay clases fijas programadas hoy'
                  : `${todaySchedules.length} clase(s) para ${getDayLabel(todayDow)}`}
              </p>
            </div>
          </div>
          <Link
            href="/asistencia"
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
          >
            + Sesión rápida
          </Link>
        </div>

        {todaySchedules.length === 0 ? (
          <div className="p-5 text-center space-y-2">
            <p className="text-sm text-slate-500">
              No tienes bloques fijos para {getDayLabel(todayDow)}.
            </p>
            <div className="flex justify-center gap-2">
              <Link
                href="/horario"
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                Armar mi horario semanal
              </Link>
              <Link
                href="/asistencia"
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                Tomar asistencia libre
              </Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {todaySchedules.map((sch) => (
              <Link
                key={sch.id}
                href={
                  sch.sessionId
                    ? `/asistencia?sessionId=${sch.sessionId}`
                    : `/asistencia?scheduleId=${sch.id}`
                }
                className="px-5 py-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg">
                      {formatTimeShort(sch.startTime)} – {formatTimeShort(sch.endTime)}
                    </span>
                    <span className="text-[11px] font-semibold uppercase text-slate-400">
                      {sch.modality === 'private' ? '1 a 1' : 'Grupal'}
                    </span>
                  </div>
                  <p className="font-bold text-sm text-slate-900 mt-1 truncate">{sch.title}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" /> {sch.playerCount} alumnos
                    </span>
                    {sch.location && <span>· {sch.location}</span>}
                  </p>
                </div>

                <div className="shrink-0">
                  {sch.attendanceTaken ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Lista tomada
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Tomar lista
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* BLOQUE 3: BANNER QUINCENAL DE EVALUACIÓN */}
      {totalActivePlayers > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Evaluación Quincenal (Stats)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  <strong>{evaluatedRecentlyCount}</strong> de <strong>{totalActivePlayers}</strong>{' '}
                  alumnos evaluados en los últimos 14 días.
                </p>
                <div className="w-48 h-2 bg-slate-100 rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-violet-600 rounded-full transition-all"
                    style={{
                      width: `${Math.round((evaluatedRecentlyCount / totalActivePlayers) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {pendingEvals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowPendingEvals((v) => !v)}
                className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition shrink-0"
              >
                {showPendingEvals
                  ? 'Ocultar pendientes'
                  : `Evaluar pendientes (${pendingEvals.length})`}
              </button>
            )}
          </div>

          {showPendingEvals && pendingEvals.length > 0 && (
            <div className="border-t border-slate-100 divide-y divide-slate-100 bg-slate-50/50">
              {pendingEvals.map((pl) => (
                <div
                  key={pl.playerId}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{pl.playerName}</p>
                    <p className="text-xs text-slate-500">
                      {pl.lastEvaluatedAt
                        ? `Última evaluación: ${formatFullDate(pl.lastEvaluatedAt)}`
                        : 'Sin evaluaciones aún'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEvalTarget(pl)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-violet-200 text-violet-700 hover:bg-violet-50 text-xs font-bold"
                  >
                    Evaluar (1 min)
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modales */}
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

      {evalTarget && (
        <EvaluationModal
          academyId={academy.id}
          sport={academy.sport}
          playerId={evalTarget.playerId}
          playerName={evalTarget.playerName}
          guardian={evalTarget.guardian}
          lastEvaluation={evalTarget.lastEvaluation}
          onClose={() => setEvalTarget(null)}
          onSaved={() => router.refresh()}
        />
      )}
      {showShareModal && (
        <ShareRegistrationModal academy={academy} onClose={() => setShowShareModal(false)} />
      )}

      {showTeamModal && canManageProfes && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-2xl bg-slate-50 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-white border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center">
                  <UserCog className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Equipo y Permisos</h2>
                  <p className="text-[11px] text-slate-500">Solo visible para Control total</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTeamModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <TeamManagerSection academyName={academy.name} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

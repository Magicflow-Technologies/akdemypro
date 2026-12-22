'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Wallet,
  MessageCircle,
  Users,
  User,
  Plus,
  X,
  Loader2,
  CheckCircle2,
  ExternalLink,
  BarChart3,
} from 'lucide-react';
import { formatCurrencyPEN, formatFullDate } from '@/lib/dates';
import { formatPaymentMethodLabel } from '@/lib/format';
import { buildPaymentReminderWhatsAppUrl } from '@/lib/whatsapp';
import { RegisterPaymentModal, type ChargeToPay } from '@/components/coach/RegisterPaymentModal';
import {
  FinanceAdminSection,
  type ExpenseRow,
} from '@/components/coach/FinanceAdminSection';
import type { AcademyFinanceSummary } from '@/lib/finance-metrics';
import type { Academy } from '@/types/database';
import type { MemberPermissions } from '@/lib/permissions';

export interface ChargeRow {
  id: string;
  playerId: string;
  playerName: string;
  concept: 'weekly_pack' | 'uniform' | 'other';
  periodLabel: string;
  dueDate: string;
  amount: number;
  status: 'pending' | 'paid' | 'partial' | 'cancelled';
  daysOverdue: number;
  guardian: {
    id: string;
    full_name: string;
    whatsapp_phone: string;
  } | null;
}

export interface PaymentHistoryRow {
  id: string;
  playerName: string;
  amount: number;
  method: string;
  paidAt: string;
  receiptUrl: string | null;
  notes: string | null;
}

interface PagosClientProps {
  academy: Academy;
  permissions: MemberPermissions;
  todayISO: string;
  charges: ChargeRow[];
  payments: PaymentHistoryRow[];
  expenses: ExpenseRow[];
  financeSummary: AcademyFinanceSummary | null;
  players: { id: string; full_name: string }[];
  collectedThisWeek: number;
  pendingUpcomingTotal: number;
  overdueTotal: number;
}

export function PagosClient({
  academy,
  permissions,
  todayISO,
  charges,
  payments,
  expenses,
  financeSummary,
  players,
  collectedThisWeek,
  pendingUpcomingTotal,
  overdueTotal,
}: PagosClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'cobros' | 'finanzas'>('cobros');
  const [groupByFamily, setGroupByFamily] = useState(false);
  const [showPaid, setShowPaid] = useState(false);
  const [payingCharges, setPayingCharges] = useState<ChargeToPay[] | null>(null);

  // Modal cobro extra / uniforme
  const [showExtraModal, setShowExtraModal] = useState(false);
  const [extraPlayerId, setExtraPlayerId] = useState(players[0]?.id || '');
  const [extraConcept, setExtraConcept] = useState<'uniform' | 'weekly_pack' | 'other'>('uniform');
  const [extraLabel, setExtraLabel] = useState('Uniforme de Academia');
  const [extraAmount, setExtraAmount] = useState(String(academy.default_uniform_fee || 80));
  const [extraSaving, setExtraSaving] = useState(false);

  const visibleCharges = useMemo(() => {
    const list = charges.filter((c) => {
      if (c.status === 'cancelled') return false;
      if (!showPaid && c.status === 'paid') return false;
      return true;
    });
    // Urgencia primero: vencidos -> hoy -> próximos -> pagados
    return [...list].sort((a, b) => {
      const rank = (c: ChargeRow) => {
        if (c.status === 'paid') return 4;
        if (c.dueDate < todayISO) return 1;
        if (c.dueDate === todayISO) return 2;
        return 3;
      };
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [charges, showPaid, todayISO]);

  // Agrupado por familia (útil para gemelos y hermanos)
  const familyGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        guardianName: string;
        guardianId: string | null;
        whatsapp: string;
        items: ChargeRow[];
        pendingTotal: number;
      }
    >();

    for (const ch of visibleCharges) {
      if (ch.status === 'paid') continue;
      const key = ch.guardian?.id || `solo-${ch.playerId}`;
      const existing = map.get(key) || {
        key,
        guardianName: ch.guardian?.full_name || ch.playerName,
        guardianId: ch.guardian?.id || null,
        whatsapp: ch.guardian?.whatsapp_phone || '',
        items: [],
        pendingTotal: 0,
      };
      existing.items.push(ch);
      existing.pendingTotal += ch.amount;
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.pendingTotal - a.pendingTotal);
  }, [visibleCharges]);

  async function handleCreateExtraCharge(e: React.FormEvent) {
    e.preventDefault();
    if (!extraPlayerId) return;
    setExtraSaving(true);
    await fetch('/api/coach/charges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: extraPlayerId,
        concept: extraConcept,
        periodLabel: extraLabel.trim() || 'Cobro adicional',
        dueDate: todayISO,
        amount: Number(extraAmount) || 0,
      }),
    });

    setExtraSaving(false);
    setShowExtraModal(false);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Pagos y Finanzas</h1>
          <p className="text-xs text-slate-500">Cobros, gastos, balance y asesor IA</p>
        </div>
        {players.length > 0 && permissions.register_payments && activeTab === 'cobros' && (
          <button
            type="button"
            onClick={() => setShowExtraModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            Uniforme / Extra
          </button>
        )}
      </div>

      {/* Sub-tabs: Cobros | Gastos y Balance IA (solo para quien ve ingresos) */}
      {permissions.view_revenue && financeSummary && (
        <div className="inline-flex bg-white border border-slate-200 p-1 rounded-2xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('cobros')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'cobros'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            Cobros a Alumnos
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('finanzas')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'finanzas'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Gastos, Balance e IA
          </button>
        </div>
      )}

      {activeTab === 'finanzas' && permissions.view_revenue && financeSummary ? (
        <FinanceAdminSection
          todayISO={todayISO}
          financeSummary={financeSummary}
          expenses={expenses}
        />
      ) : (
        <>

      {/* KPIs semanales según permisos */}
      <div
        className={`grid gap-2.5 sm:gap-4 ${
          permissions.view_revenue ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {permissions.view_revenue && (
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4">
            <p className="text-[11px] font-semibold text-slate-500">Cobrado (sem.)</p>
            <p className="text-lg sm:text-2xl font-extrabold text-emerald-600 mt-1">
              {formatCurrencyPEN(collectedThisWeek)}
            </p>
          </div>
        )}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold text-slate-500">Por cobrar</p>
          <p className="text-lg sm:text-2xl font-extrabold text-amber-600 mt-1">
            {formatCurrencyPEN(pendingUpcomingTotal)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold text-slate-500">Atrasado</p>
          <p className="text-lg sm:text-2xl font-extrabold text-red-600 mt-1">
            {formatCurrencyPEN(overdueTotal)}
          </p>
        </div>
      </div>

      {/* Controles de vista */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex bg-white border border-slate-200 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setGroupByFamily(false)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              !groupByFamily ? 'bg-slate-900 text-white' : 'text-slate-500'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Por alumno
          </button>
          <button
            type="button"
            onClick={() => setGroupByFamily(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              groupByFamily ? 'bg-slate-900 text-white' : 'text-slate-500'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Por familia
          </button>
        </div>

        {!groupByFamily && (
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showPaid}
              onChange={(e) => setShowPaid(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded"
            />
            Mostrar pagados
          </label>
        )}
      </div>

      {/* VISTA AGRUPADA POR FAMILIA (Gemelos y Hermanos) */}
      {groupByFamily ? (
        <div className="space-y-3">
          {familyGroups.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">¡Todas las familias están al día!</p>
            </div>
          ) : (
            familyGroups.map((fam) => {
              const waUrl = fam.whatsapp
                ? buildPaymentReminderWhatsAppUrl({
                    guardianPhone: fam.whatsapp,
                    guardianName: fam.guardianName,
                    playerName: fam.items.map((i) => i.playerName).join(' y '),
                    periodLabel: `${fam.items.length} cobro(s) pendientes`,
                    amount: fam.pendingTotal,
                    yapeNumber: academy.yape_number,
                    plinNumber: academy.plin_number,
                    holderName: academy.payment_holder_name,
                  })
                : null;

              return (
                <div
                  key={fam.key}
                  className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-base text-slate-900">{fam.guardianName}</p>
                      <p className="text-xs text-slate-500">
                        {fam.items.length} cobro(s) pendiente(s)
                      </p>
                    </div>
                    <p className="text-lg font-extrabold text-slate-900">
                      {formatCurrencyPEN(fam.pendingTotal)}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-3 space-y-1.5">
                    {fam.items.map((ch) => (
                      <div key={ch.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-700">
                          <strong>{ch.playerName}</strong> · {ch.periodLabel}
                        </span>
                        <span className="font-bold text-slate-900">
                          {formatCurrencyPEN(ch.amount)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    {permissions.register_payments && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayingCharges(
                            fam.items.map((i) => ({
                              id: i.id,
                              playerId: i.playerId,
                              playerName: i.playerName,
                              guardianId: fam.guardianId,
                              concept: i.concept,
                              periodLabel: i.periodLabel,
                              amount: i.amount,
                            }))
                          )
                        }
                        className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        Cobrar todo ({formatCurrencyPEN(fam.pendingTotal)})
                      </button>
                    )}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="py-2.5 px-4 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* VISTA INDIVIDUAL POR ALUMNO */
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          {visibleCharges.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">No hay cobros pendientes</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleCharges.map((ch) => {
                const isPaid = ch.status === 'paid';
                const isOverdue = !isPaid && ch.dueDate < todayISO;
                const isDueToday = !isPaid && ch.dueDate === todayISO;

                const waUrl = ch.guardian
                  ? buildPaymentReminderWhatsAppUrl({
                      guardianPhone: ch.guardian.whatsapp_phone,
                      guardianName: ch.guardian.full_name,
                      playerName: ch.playerName,
                      periodLabel: ch.periodLabel,
                      amount: ch.amount,
                      yapeNumber: academy.yape_number,
                      plinNumber: academy.plin_number,
                      holderName: academy.payment_holder_name,
                    })
                  : null;

                return (
                  <div
                    key={ch.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/alumnos/${ch.playerId}`}
                          className="font-bold text-sm text-slate-900 hover:text-emerald-700"
                        >
                          {ch.playerName}
                        </Link>
                        {isPaid ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Al día
                          </span>
                        ) : isOverdue ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                            Atrasado {ch.daysOverdue}d
                          </span>
                        ) : isDueToday ? (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            Vence hoy
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            Vence {formatFullDate(ch.dueDate)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {ch.periodLabel} ·{' '}
                        <strong className="text-slate-900">{formatCurrencyPEN(ch.amount)}</strong>
                        {ch.guardian ? ` · ${ch.guardian.full_name}` : ''}
                      </p>
                    </div>

                    {!isPaid && (
                      <div className="flex items-center gap-2 shrink-0">
                        {permissions.register_payments && (
                          <button
                            type="button"
                            onClick={() =>
                              setPayingCharges([
                                {
                                  id: ch.id,
                                  playerId: ch.playerId,
                                  playerName: ch.playerName,
                                  guardianId: ch.guardian?.id || null,
                                  concept: ch.concept,
                                  periodLabel: ch.periodLabel,
                                  amount: ch.amount,
                                },
                              ])
                            }
                            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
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
                            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Últimos pagos recibidos (Solo si tiene permiso Ver ingresos totales) */}
      {permissions.view_revenue && payments.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Últimos ingresos registrados
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {payments.slice(0, 10).map((pay) => (
              <div key={pay.id} className="px-5 py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {pay.playerName}{' '}
                    <span className="text-emerald-600 font-extrabold">
                      +{formatCurrencyPEN(pay.amount)}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    <span className="font-bold text-slate-700">
                      {formatPaymentMethodLabel(pay.method)}
                    </span>{' '}
                    · {formatFullDate(pay.paidAt)}
                    {pay.notes ? ` · ${pay.notes}` : ''}
                  </p>
                </div>
                {pay.receiptUrl && (
                  <a
                    href={pay.receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline shrink-0"
                  >
                    Voucher <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
        </>
      )}

      {/* Modal Cobrar */}
      {payingCharges && (
        <RegisterPaymentModal
          academyId={academy.id}
          charges={payingCharges}
          onClose={() => setPayingCharges(null)}
          onSuccess={() => {
            setPayingCharges(null);
            router.refresh();
          }}
        />
      )}

      {/* Modal Cobro Extra / Uniforme */}
      {showExtraModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Generar Cobro Extra / Uniforme</h2>
              <button
                type="button"
                onClick={() => setShowExtraModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateExtraCharge} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Alumno</label>
                <select
                  value={extraPlayerId}
                  onChange={(e) => setExtraPlayerId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Concepto</label>
                <select
                  value={extraConcept}
                  onChange={(e) => {
                    const val = e.target.value as 'uniform' | 'weekly_pack' | 'other';
                    setExtraConcept(val);
                    if (val === 'uniform') {
                      setExtraLabel('Uniforme de Academia');
                      setExtraAmount(String(academy.default_uniform_fee || 80));
                    } else if (val === 'weekly_pack') {
                      setExtraLabel('Pack semanal adicional');
                      setExtraAmount(String(academy.default_weekly_fee || 50));
                    } else {
                      setExtraLabel('Otro concepto');
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="uniform">Uniforme</option>
                  <option value="weekly_pack">Pack semanal</option>
                  <option value="other">Otro</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Descripción</label>
                  <input
                    required
                    value={extraLabel}
                    onChange={(e) => setExtraLabel(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Monto (S/)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={extraAmount}
                    onChange={(e) => setExtraAmount(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={extraSaving}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {extraSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Crear cobro pendiente'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

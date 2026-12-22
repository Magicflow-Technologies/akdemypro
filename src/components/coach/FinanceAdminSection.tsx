'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  X,
  Loader2,
  Sparkles,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Receipt,
} from 'lucide-react';
import { formatCurrencyPEN, formatFullDate } from '@/lib/dates';
import { formatExpenseCategoryLabel, formatPaymentMethodLabel } from '@/lib/format';
import type { AcademyFinanceSummary } from '@/lib/finance-metrics';
import type { ExpenseCategory, PaymentMethod } from '@/types/database';
import type { FinanceAdviceResponse } from '@/app/api/coach/ai/finance-advice/route';

export interface ExpenseRow {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  method: PaymentMethod;
  expenseDate: string;
  notes: string | null;
}

interface FinanceAdminSectionProps {
  todayISO: string;
  financeSummary: AcademyFinanceSummary;
  expenses: ExpenseRow[];
}

const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'cancha', label: 'Alquiler de cancha' },
  { value: 'material', label: 'Material deportivo' },
  { value: 'profesores', label: 'Pago a profesores' },
  { value: 'uniformes', label: 'Uniformes / Indumentaria' },
  { value: 'marketing', label: 'Marketing y publicidad' },
  { value: 'transporte', label: 'Transporte' },
  { value: 'servicios', label: 'Servicios / Agua / Luz' },
  { value: 'otro', label: 'Otros gastos' },
];

const ADVICE_QUICK_QUESTIONS = [
  '¿Cómo aumento mis ingresos este mes?',
  '¿Dónde puedo reducir costos sin bajar calidad?',
  '¿En qué conviene reinvertir mi ganancia?',
];

const ADVICE_CATEGORY_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  aumentar_ventas: {
    label: 'Aumentar ventas',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  },
  reducir_costos: {
    label: 'Optimizar costos',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  },
  inversion: {
    label: 'Inversión / Crecimiento',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  },
  cobranza: {
    label: 'Recuperar cobranza',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  },
};

export function FinanceAdminSection({
  todayISO,
  financeSummary,
  expenses,
}: FinanceAdminSectionProps) {
  const router = useRouter();
  const [periodFilter, setPeriodFilter] = useState<'this_month' | 'prev_month' | 'all'>('this_month');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');

  // Modal nuevo gasto
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('cancha');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('yape');
  const [expenseDate, setExpenseDate] = useState(todayISO);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Asesor Financiero IA
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState<string | null>(null);
  const [advice, setAdvice] = useState<FinanceAdviceResponse | null>(null);
  const [customQuestion, setCustomQuestion] = useState('');

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (periodFilter === 'this_month' && e.expenseDate.slice(0, 7) !== financeSummary.currentMonthKey) {
        return false;
      }
      if (periodFilter === 'prev_month' && e.expenseDate.slice(0, 7) !== financeSummary.prevMonthKey) {
        return false;
      }
      if (categoryFilter !== 'all' && e.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [expenses, periodFilter, categoryFilter, financeSummary.currentMonthKey, financeSummary.prevMonthKey]);

  const filteredExpensesTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const maxBarValue = useMemo(() => {
    const vals = financeSummary.monthlySeries.flatMap((m) => [m.income, m.expenses]);
    return Math.max(100, ...vals);
  }, [financeSummary.monthlySeries]);

  async function handleCreateExpense(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await fetch('/api/coach/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          category,
          amount: Number(amount),
          method,
          expenseDate,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'No se pudo guardar el gasto.');
        setSaving(false);
        return;
      }
      setTitle('');
      setAmount('');
      setNotes('');
      setExpenseDate(todayISO);
      setShowAddModal(false);
      router.refresh();
    } catch {
      setFormError('Error de conexión al guardar.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteExpense(id: string) {
    if (!confirm('¿Eliminar este gasto del registro?')) return;
    setDeletingId(id);
    try {
      await fetch(`/api/coach/expenses?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAskFinanceAdvisor(questionOverride?: string) {
    setAdviceError(null);
    setAdviceLoading(true);
    const q = (questionOverride ?? customQuestion).trim();
    try {
      const res = await fetch('/api/coach/ai/finance-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdviceError(data.error || 'No se pudo generar el análisis financiero.');
        return;
      }
      setAdvice(data.advice);
      if (questionOverride) setCustomQuestion('');
    } catch {
      setAdviceError('Error de conexión con el Asesor IA.');
    } finally {
      setAdviceLoading(false);
    }
  }

  const isPositiveNet = financeSummary.netThisMonth >= 0;

  return (
    <div className="space-y-5">
      {/* Cabecera de acción rápida */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Administración del mes ({financeSummary.currentMonthKey})
          </p>
          <p className="text-sm text-slate-600 mt-0.5">
            Registra salidas manualmente o díctalas al <strong>Asistente IA</strong> (ej. &quot;Pagué S/ 120 de cancha por Yape&quot;).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Registrar Gasto / Salida
        </button>
      </div>

      {/* 4 KPIs Financieros del Mes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase text-slate-400">Ingresos mes</p>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-600 mt-1">
            {formatCurrencyPEN(financeSummary.incomeThisMonth)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
            {financeSummary.incomeDeltaPercent !== null ? (
              <>
                {financeSummary.incomeDeltaPercent >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 text-rose-500" />
                )}
                <span>
                  {financeSummary.incomeDeltaPercent >= 0 ? '+' : ''}
                  {financeSummary.incomeDeltaPercent}% vs mes anterior
                </span>
              </>
            ) : (
              <span>Proyectado: {formatCurrencyPEN(financeSummary.projectedMonthlyRevenue)}</span>
            )}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase text-slate-400">Gastos mes</p>
            <TrendingDown className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-rose-600 mt-1">
            {formatCurrencyPEN(financeSummary.expensesThisMonth)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Mes ant.: {formatCurrencyPEN(financeSummary.expensesPrevMonth)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase text-slate-400">Utilidad Neta</p>
            <PiggyBank className={`w-4 h-4 ${isPositiveNet ? 'text-emerald-600' : 'text-rose-600'}`} />
          </div>
          <p
            className={`text-xl sm:text-2xl font-extrabold mt-1 ${
              isPositiveNet ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {formatCurrencyPEN(financeSummary.netThisMonth)}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1">
            Margen neto:{' '}
            <span className={financeSummary.marginPercentThisMonth >= 40 ? 'text-emerald-600' : 'text-amber-600'}>
              {financeSummary.marginPercentThisMonth}%
            </span>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase text-slate-400">Métricas clave</p>
            <Target className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
            {formatCurrencyPEN(financeSummary.avgWeeklyFee)}
            <span className="text-xs font-semibold text-slate-400"> /sem</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {financeSummary.activePlayersCount} alumnos ·{' '}
            {financeSummary.attendanceRatePercent !== null
              ? `${financeSummary.attendanceRatePercent}% asist.`
              : `${financeSummary.groupPlayersCount} grup. / ${financeSummary.privatePlayersCount} priv.`}
          </p>
        </div>
      </div>

      {/* ASESOR FINANCIERO IA (DEEPSEEK) */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-5 sm:p-6 shadow-lg border border-emerald-500/20 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                Asesor Financiero IA
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Analiza tus ingresos, gastos, tarifas y deudas reales para darte estrategias de ventas, ahorro e inversión.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={adviceLoading}
            onClick={() => handleAskFinanceAdvisor()}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0 transition"
          >
            {adviceLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analizando cifras...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {advice ? 'Actualizar análisis' : 'Analizar mis finanzas'}
              </>
            )}
          </button>
        </div>

        {/* Pregunta personalizada o rápida */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {ADVICE_QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={adviceLoading}
                onClick={() => handleAskFinanceAdvisor(q)}
                className="text-[11px] font-semibold px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-emerald-100 transition"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customQuestion.trim() && !adviceLoading) {
                  handleAskFinanceAdvisor();
                }
              }}
              placeholder="Ej. ¿Me conviene abrir un grupo los sábados o subir la tarifa?"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              disabled={adviceLoading || !customQuestion.trim()}
              onClick={() => handleAskFinanceAdvisor()}
              className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-emerald-50 disabled:opacity-40 text-xs font-bold shrink-0 transition"
            >
              Consultar
            </button>
          </div>
        </div>

        {adviceError && (
          <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-400/30 text-rose-200 text-xs font-semibold">
            {adviceError}
          </div>
        )}

        {/* Resultado del Análisis IA */}
        {advice && (
          <div className="space-y-4 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                  advice.healthStatus === 'excelente' || advice.healthStatus === 'saludable'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : advice.healthStatus === 'alerta'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                }`}
              >
                {advice.healthStatus === 'excelente' || advice.healthStatus === 'saludable' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                Salud financiera: {advice.healthStatus}
              </span>
            </div>

            <p className="text-sm text-slate-100 leading-relaxed">{advice.executiveSummary}</p>

            {advice.kpisHighlight.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {advice.kpisHighlight.map((hl, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/5 border border-white/10 p-3 text-xs text-slate-200 flex items-start gap-2"
                  >
                    <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>{hl}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {advice.recommendations.map((rec, idx) => {
                const meta = ADVICE_CATEGORY_META[rec.category] || {
                  label: 'Recomendación',
                  badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                };
                return (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white/[0.07] border border-white/10 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-extrabold text-emerald-300">
                        {rec.estimatedImpact}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white">{rec.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{rec.action}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Gráficos: Flujo mensual + Distribución de gastos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Flujo últimos 4 meses */}
        <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-slate-500" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Ingresos vs Gastos (4 meses)
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Ingresos
              </span>
              <span className="inline-flex items-center gap-1 text-rose-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" /> Gastos
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 items-end h-40 pt-3">
            {financeSummary.monthlySeries.map((pt) => {
              const incH = Math.max(4, Math.round((pt.income / maxBarValue) * 100));
              const expH = Math.max(4, Math.round((pt.expenses / maxBarValue) * 100));
              return (
                <div key={pt.monthKey} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="flex items-end gap-1.5 h-28 w-full justify-center">
                    <div className="flex flex-col items-center justify-end h-full w-6 sm:w-8">
                      <span className="text-[9px] font-bold text-emerald-700 mb-1 truncate max-w-full">
                        {pt.income > 0 ? Math.round(pt.income) : ''}
                      </span>
                      <div
                        style={{ height: `${incH}%` }}
                        className="w-full rounded-t-lg bg-emerald-500 transition-all"
                        title={`Ingresos ${pt.label}: ${formatCurrencyPEN(pt.income)}`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end h-full w-6 sm:w-8">
                      <span className="text-[9px] font-bold text-rose-700 mb-1 truncate max-w-full">
                        {pt.expenses > 0 ? Math.round(pt.expenses) : ''}
                      </span>
                      <div
                        style={{ height: `${expH}%` }}
                        className="w-full rounded-t-lg bg-rose-500 transition-all"
                        title={`Gastos ${pt.label}: ${formatCurrencyPEN(pt.expenses)}`}
                      />
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold text-slate-700">{pt.label}</p>
                    <p
                      className={`text-[10px] font-bold ${
                        pt.net >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {pt.net >= 0 ? '+' : ''}
                      {Math.round(pt.net)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Gastos por categoría del mes */}
        <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              ¿En qué se fue el dinero este mes?
            </h2>
            <span className="text-xs font-extrabold text-rose-600">
              {formatCurrencyPEN(financeSummary.expensesThisMonth)}
            </span>
          </div>

          {financeSummary.expensesByCategoryThisMonth.length === 0 ? (
            <div className="py-8 text-center">
              <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-500">
                Aún no registras gastos en este mes.
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Registra alquiler de cancha, balones o pagos a profes para ver tu margen real.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {financeSummary.expensesByCategoryThisMonth.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">{cat.label}</span>
                    <span className="font-bold text-slate-900">
                      {formatCurrencyPEN(cat.amount)}{' '}
                      <span className="text-slate-400 font-semibold">({cat.percent}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, cat.percent)}%` }}
                      className="h-full rounded-full bg-rose-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Historial de Gastos / Salidas */}
      <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Registro de Gastos y Salidas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Total filtrado:{' '}
              <strong className="text-rose-600">{formatCurrencyPEN(filteredExpensesTotal)}</strong> (
              {filteredExpenses.length} movimiento{filteredExpenses.length === 1 ? '' : 's'})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as 'this_month' | 'prev_month' | 'all')}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="this_month">Este mes</option>
              <option value="prev_month">Mes anterior</option>
              <option value="all">Todos los meses</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="all">Todas las categorías</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-bold text-slate-700">Sin gastos en este filtro</p>
            <p className="text-xs text-slate-400 mt-1">
              Usa &quot;Registrar Gasto / Salida&quot; o díctaselo al Asistente IA.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredExpenses.map((ex) => (
              <div
                key={ex.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-slate-900 truncate">{ex.title}</p>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {formatExpenseCategoryLabel(ex.category)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    <span className="font-semibold text-slate-700">
                      {formatPaymentMethodLabel(ex.method)}
                    </span>{' '}
                    · {formatFullDate(ex.expenseDate)}
                    {ex.notes ? ` · ${ex.notes}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-sm font-extrabold text-rose-600">
                    -{formatCurrencyPEN(ex.amount)}
                  </span>
                  <button
                    type="button"
                    disabled={deletingId === ex.id}
                    onClick={() => handleDeleteExpense(ex.id)}
                    title="Eliminar gasto"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  >
                    {deletingId === ex.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal Registrar Gasto */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Registrar Gasto / Salida</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateExpense} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Descripción del gasto *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Alquiler de cancha martes"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Categoría</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Monto (S/) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.5"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="120"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Medio de pago</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="yape">Yape</option>
                    <option value="plin">Plin</option>
                    <option value="cash">Efectivo</option>
                    <option value="transfer">Transferencia</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Fecha</label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nota (opcional)</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Cancha sintética 2 horas"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar Gasto'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

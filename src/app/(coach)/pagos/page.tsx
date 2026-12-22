import { redirect } from 'next/navigation';
import { requireCoachAcademy } from '@/lib/academy-server';
import { getAcademySnapshot } from '@/lib/academy-snapshot';
import { computeAcademyFinanceSummary } from '@/lib/finance-metrics';
import { canAccessPaymentsTab } from '@/lib/permissions';
import { getCurrentWeekWindow, getTodayLimaISO, daysBetween } from '@/lib/dates';
import {
  PagosClient,
  type ChargeRow,
  type PaymentHistoryRow,
} from '@/components/coach/PagosClient';
import type { ExpenseRow } from '@/components/coach/FinanceAdminSection';

export const dynamic = 'force-dynamic';

export default async function PagosPage() {
  const { academy, permissions } = await requireCoachAcademy();
  if (!canAccessPaymentsTab(permissions)) {
    redirect('/hoy');
  }
  const snap = await getAcademySnapshot(academy.id);

  const todayISO = getTodayLimaISO();
  const weekWin = getCurrentWeekWindow(1, todayISO);

  const playerMap = new Map(snap.players.map((p) => [p.id, p]));
  const guardianMap = new Map(snap.guardians.map((g) => [g.id, g]));
  const guardianByPlayer = new Map<
    string,
    { id: string; full_name: string; whatsapp_phone: string }
  >();

  for (const l of snap.guardianLinks) {
    const g = guardianMap.get(l.guardian_id);
    if (g && !guardianByPlayer.has(l.player_id)) {
      guardianByPlayer.set(l.player_id, {
        id: g.id,
        full_name: g.full_name,
        whatsapp_phone: g.whatsapp_phone,
      });
    }
  }

  const charges: ChargeRow[] = snap.charges.map((c) => ({
    id: c.id,
    playerId: c.player_id,
    playerName: playerMap.get(c.player_id)?.full_name || 'Alumno',
    concept: c.concept,
    periodLabel: c.period_label,
    dueDate: c.due_date,
    amount: Number(c.amount),
    status: c.status,
    daysOverdue:
      c.status === 'paid' || c.status === 'cancelled'
        ? 0
        : Math.max(0, daysBetween(c.due_date, todayISO)),
    guardian: guardianByPlayer.get(c.player_id) || null,
  }));

  const payments: PaymentHistoryRow[] = snap.payments.map((pay) => ({
    id: pay.id,
    playerName: playerMap.get(pay.player_id)?.full_name || 'Alumno',
    amount: Number(pay.amount),
    method: pay.method,
    paidAt: pay.paid_at,
    receiptUrl: pay.receipt_url,
    notes: pay.notes,
  }));

  const collectedThisWeek = payments
    .filter((p) => p.paidAt.slice(0, 10) >= weekWin.periodStart)
    .reduce((sum, p) => sum + p.amount, 0);

  const overdueTotal = charges
    .filter((c) => (c.status === 'pending' || c.status === 'partial') && c.dueDate < todayISO)
    .reduce((sum, c) => sum + c.amount, 0);

  const pendingUpcomingTotal = charges
    .filter((c) => (c.status === 'pending' || c.status === 'partial') && c.dueDate >= todayISO)
    .reduce((sum, c) => sum + c.amount, 0);

  const expenses: ExpenseRow[] = permissions.view_revenue
    ? snap.expenses.map((ex) => ({
        id: ex.id,
        title: ex.title,
        category: ex.category,
        amount: Number(ex.amount),
        method: ex.method,
        expenseDate: ex.expense_date,
        notes: ex.notes,
      }))
    : [];

  const financeSummary = permissions.view_revenue
    ? computeAcademyFinanceSummary(snap, todayISO)
    : null;

  return (
    <PagosClient
      academy={academy}
      permissions={permissions}
      todayISO={todayISO}
      charges={permissions.view_debts || permissions.register_payments ? charges : []}
      payments={permissions.view_revenue ? payments : []}
      expenses={expenses}
      financeSummary={financeSummary}
      players={snap.players.map((p) => ({ id: p.id, full_name: p.full_name }))}
      collectedThisWeek={permissions.view_revenue ? collectedThisWeek : 0}
      pendingUpcomingTotal={permissions.view_debts || permissions.register_payments ? pendingUpcomingTotal : 0}
      overdueTotal={permissions.view_debts || permissions.register_payments ? overdueTotal : 0}
    />
  );
}

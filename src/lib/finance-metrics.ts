import type { AcademySnapshot } from '@/lib/academy-snapshot';
import { formatExpenseCategoryLabel } from '@/lib/format';
import type { ExpenseCategory } from '@/types/database';

export interface MonthlyFlowPoint {
  monthKey: string; // YYYY-MM
  label: string; // Ej. "Dic"
  income: number;
  expenses: number;
  net: number;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  label: string;
  amount: number;
  percent: number;
}

export interface AcademyFinanceSummary {
  currentMonthKey: string;
  prevMonthKey: string;
  incomeThisMonth: number;
  expensesThisMonth: number;
  netThisMonth: number;
  marginPercentThisMonth: number;
  incomePrevMonth: number;
  expensesPrevMonth: number;
  netPrevMonth: number;
  incomeDeltaPercent: number | null;
  activePlayersCount: number;
  groupPlayersCount: number;
  privatePlayersCount: number;
  bothPlayersCount: number;
  avgWeeklyFee: number;
  projectedMonthlyRevenue: number;
  overdueDebtTotal: number;
  overdueChargesCount: number;
  pendingChargesTotal: number;
  attendanceRatePercent: number | null;
  monthlySeries: MonthlyFlowPoint[];
  expensesByCategoryThisMonth: CategoryBreakdownItem[];
}

const SHORT_MONTHS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + deltaMonths, 1));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function monthKeyToLabel(monthKey: string): string {
  const [, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return SHORT_MONTHS[idx];
}

export function computeAcademyFinanceSummary(
  snap: AcademySnapshot,
  todayISO: string
): AcademyFinanceSummary {
  const currentMonthKey = todayISO.slice(0, 7);
  const prevMonthKey = shiftMonthKey(currentMonthKey, -1);

  const monthKeys = [
    shiftMonthKey(currentMonthKey, -3),
    shiftMonthKey(currentMonthKey, -2),
    prevMonthKey,
    currentMonthKey,
  ];

  const incomeByMonth = new Map<string, number>();
  const expenseByMonth = new Map<string, number>();

  for (const p of snap.payments) {
    const mk = p.paid_at.slice(0, 7);
    incomeByMonth.set(mk, (incomeByMonth.get(mk) || 0) + Number(p.amount));
  }

  const catTotalsThisMonth = new Map<ExpenseCategory, number>();
  for (const ex of snap.expenses) {
    const mk = ex.expense_date.slice(0, 7);
    const amt = Number(ex.amount);
    expenseByMonth.set(mk, (expenseByMonth.get(mk) || 0) + amt);
    if (mk === currentMonthKey) {
      catTotalsThisMonth.set(ex.category, (catTotalsThisMonth.get(ex.category) || 0) + amt);
    }
  }

  const incomeThisMonth = Math.round((incomeByMonth.get(currentMonthKey) || 0) * 100) / 100;
  const expensesThisMonth = Math.round((expenseByMonth.get(currentMonthKey) || 0) * 100) / 100;
  const netThisMonth = Math.round((incomeThisMonth - expensesThisMonth) * 100) / 100;
  const marginPercentThisMonth =
    incomeThisMonth > 0 ? Math.round((netThisMonth / incomeThisMonth) * 100) : 0;

  const incomePrevMonth = Math.round((incomeByMonth.get(prevMonthKey) || 0) * 100) / 100;
  const expensesPrevMonth = Math.round((expenseByMonth.get(prevMonthKey) || 0) * 100) / 100;
  const netPrevMonth = Math.round((incomePrevMonth - expensesPrevMonth) * 100) / 100;

  const incomeDeltaPercent =
    incomePrevMonth > 0
      ? Math.round(((incomeThisMonth - incomePrevMonth) / incomePrevMonth) * 100)
      : null;

  const monthlySeries: MonthlyFlowPoint[] = monthKeys.map((mk) => {
    const inc = Math.round((incomeByMonth.get(mk) || 0) * 100) / 100;
    const exp = Math.round((expenseByMonth.get(mk) || 0) * 100) / 100;
    return {
      monthKey: mk,
      label: monthKeyToLabel(mk),
      income: inc,
      expenses: exp,
      net: Math.round((inc - exp) * 100) / 100,
    };
  });

  const expensesByCategoryThisMonth: CategoryBreakdownItem[] = Array.from(
    catTotalsThisMonth.entries()
  )
    .map(([category, amount]) => ({
      category,
      label: formatExpenseCategoryLabel(category),
      amount: Math.round(amount * 100) / 100,
      percent: expensesThisMonth > 0 ? Math.round((amount / expensesThisMonth) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const activePlayersCount = snap.players.length;
  let groupPlayersCount = 0;
  let privatePlayersCount = 0;
  let bothPlayersCount = 0;
  let totalProjectedMonthly = 0;

  for (const enr of snap.enrollments) {
    if (enr.modality === 'group') groupPlayersCount++;
    else if (enr.modality === 'private') privatePlayersCount++;
    else bothPlayersCount++;
    const amt = Number(enr.amount) || 0;
    if (enr.billing_cycle === 'monthly') totalProjectedMonthly += amt;
    else if (enr.billing_cycle === 'biweekly') totalProjectedMonthly += amt * 2;
    else totalProjectedMonthly += amt * 4.33;
  }

  const projectedMonthlyRevenue = Math.round(totalProjectedMonthly);
  const avgWeeklyFee =
    snap.enrollments.length > 0
      ? Math.round((totalProjectedMonthly / 4.33 / snap.enrollments.length) * 10) / 10
      : 0;

  const overdueCharges = snap.charges.filter(
    (c) => (c.status === 'pending' || c.status === 'partial') && c.due_date < todayISO
  );
  const overdueDebtTotal = overdueCharges.reduce((s, c) => s + Number(c.amount), 0);
  const pendingChargesTotal = snap.charges
    .filter((c) => c.status === 'pending' || c.status === 'partial')
    .reduce((s, c) => s + Number(c.amount), 0);

  let totalAtt = 0;
  let presentAtt = 0;
  for (const sess of snap.recentSessions) {
    for (const a of sess.attendance) {
      totalAtt++;
      if (a.status === 'present') presentAtt++;
    }
  }
  const attendanceRatePercent = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : null;

  return {
    currentMonthKey,
    prevMonthKey,
    incomeThisMonth,
    expensesThisMonth,
    netThisMonth,
    marginPercentThisMonth,
    incomePrevMonth,
    expensesPrevMonth,
    netPrevMonth,
    incomeDeltaPercent,
    activePlayersCount,
    groupPlayersCount,
    privatePlayersCount,
    bothPlayersCount,
    avgWeeklyFee,
    projectedMonthlyRevenue,
    overdueDebtTotal,
    overdueChargesCount: overdueCharges.length,
    pendingChargesTotal,
    attendanceRatePercent,
    monthlySeries,
    expensesByCategoryThisMonth,
  };
}

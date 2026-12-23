export const DAYS_OF_WEEK: { value: number; label: string; short: string }[] = [
  { value: 1, label: 'Lunes', short: 'Lun' },
  { value: 2, label: 'Martes', short: 'Mar' },
  { value: 3, label: 'Miércoles', short: 'Mié' },
  { value: 4, label: 'Jueves', short: 'Jue' },
  { value: 5, label: 'Viernes', short: 'Vie' },
  { value: 6, label: 'Sábado', short: 'Sáb' },
  { value: 7, label: 'Domingo', short: 'Dom' },
];

const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/**
 * Devuelve la fecha actual en zona horaria de Perú (America/Lima) en formato YYYY-MM-DD.
 */
export function getTodayLimaISO(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Convierte YYYY-MM-DD a Date UTC al mediodía para evitar saltos por zona horaria.
 */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return formatISODate(d);
}

/**
 * Devuelve el día de la semana ISO (1=Lunes .. 7=Domingo) para una fecha YYYY-MM-DD.
 */
export function getIsoDayOfWeek(iso: string): number {
  const jsDay = parseISODate(iso).getUTCDay(); // 0=Dom, 1=Lun..6=Sab
  return jsDay === 0 ? 7 : jsDay;
}

export function getDayLabel(dayOfWeek: number, short = false): string {
  const found = DAYS_OF_WEEK.find((d) => d.value === dayOfWeek);
  return found ? (short ? found.short : found.label) : '';
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = parseISODate(iso.slice(0, 10));
  return `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]}`;
}

export function formatFullDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = parseISODate(iso.slice(0, 10));
  return `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatTimeShort(timeStr: string): string {
  return timeStr.slice(0, 5);
}

export function calculateAge(birthDate: string | null | undefined): number | null {
  if (!birthDate) return null;
  const today = parseISODate(getTodayLimaISO());
  const birth = parseISODate(birthDate);
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const m = today.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < birth.getUTCDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function daysBetween(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO).getTime();
  const b = parseISODate(toISO).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Calcula el lunes (inicio) y domingo (fin) de la semana actual en Perú,
 * y el vencimiento según el día de pago acordado del alumno (1=Lun..7=Dom).
 */
export function getCurrentWeekWindow(paymentDayOfWeek: number, referenceISO = getTodayLimaISO()) {
  const currentDow = getIsoDayOfWeek(referenceISO);
  const mondayISO = addDaysISO(referenceISO, -(currentDow - 1));
  const sundayISO = addDaysISO(mondayISO, 6);
  const dueDateISO = addDaysISO(mondayISO, paymentDayOfWeek - 1);
  const periodLabel = `Semana ${formatShortDate(mondayISO)} – ${formatShortDate(sundayISO)}`;
  return {
    periodStart: mondayISO,
    periodEnd: sundayISO,
    dueDate: dueDateISO,
    periodLabel,
  };
}

/**
 * Calcula la ventana de cobro actual según la frecuencia del alumno:
 * - weekly: lunes a domingo + día de semana (1..7)
 * - biweekly: 1.ª quincena (1-15) o 2.ª quincena (16-fin de mes)
 * - monthly: mes completo + día de vencimiento del mes (1..28)
 */
export function getCurrentBillingWindow(params: {
  billingCycle: 'weekly' | 'biweekly' | 'monthly' | 'session_pack';
  paymentDayOfWeek?: number;
  paymentDayOfMonth?: number;
  referenceISO?: string;
}) {
  const ref = params.referenceISO || getTodayLimaISO();
  const cycle = params.billingCycle || 'weekly';

  if (cycle === 'monthly') {
    const [yStr, mStr] = ref.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const payDay = Math.min(28, Math.max(1, Number(params.paymentDayOfMonth) || 1));
    const mm = String(month).padStart(2, '0');
    const ddDue = String(payDay).padStart(2, '0');
    const ddEnd = String(lastDay).padStart(2, '0');
    return {
      periodStart: `${year}-${mm}-01`,
      periodEnd: `${year}-${mm}-${ddEnd}`,
      dueDate: `${year}-${mm}-${ddDue}`,
      periodLabel: `Mensualidad ${MONTHS_SHORT[month - 1]} ${year}`,
    };
  }

  if (cycle === 'biweekly') {
    const [yStr, mStr, dStr] = ref.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    const mm = String(month).padStart(2, '0');
    if (day <= 15) {
      return {
        periodStart: `${year}-${mm}-01`,
        periodEnd: `${year}-${mm}-15`,
        dueDate: `${year}-${mm}-01`,
        periodLabel: `1.ª Quincena ${MONTHS_SHORT[month - 1]} ${year}`,
      };
    }
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return {
      periodStart: `${year}-${mm}-16`,
      periodEnd: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
      dueDate: `${year}-${mm}-16`,
      periodLabel: `2.ª Quincena ${MONTHS_SHORT[month - 1]} ${year}`,
    };
  }

  return getCurrentWeekWindow(params.paymentDayOfWeek || 1, ref);
}

export function formatCurrencyPEN(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  return `S/ ${num.toFixed(2).replace(/\.00$/, '')}`;
}

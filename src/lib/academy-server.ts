import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { COACH_COOKIE_NAME, verifyCoachSession } from '@/lib/coach-session';
import { getCurrentWeekWindow, getTodayLimaISO } from '@/lib/dates';
import type { Academy } from '@/types/database';

export interface AccountInfo {
  id: string;
  email: string;
  full_name: string;
  role: 'coach' | 'admin';
  active: boolean;
  plan_status: 'trial' | 'pro' | 'founder' | 'suspended';
  trial_ends_at: string | null;
}

// Caché ligero en memoria del servidor con Stale-While-Revalidate
const academyCache = new Map<
  string,
  { data: Academy; freshUntil: number; staleUntil: number }
>();
const accountCache = new Map<
  string,
  { data: AccountInfo; freshUntil: number; staleUntil: number }
>();
const weeklyChargesCheckedDay = new Map<string, string>(); // academyId -> YYYY-MM-DD
const ACADEMY_FRESH_MS = 60_000;
const ACADEMY_STALE_MS = 10 * 60_000;

export function invalidateAcademyCache(userId: string) {
  academyCache.delete(userId);
}

export function invalidateAccountCache(userId: string) {
  accountCache.delete(userId);
}

export function invalidateWeeklyChargesCache(academyId: string) {
  weeklyChargesCheckedDay.delete(academyId);
}

export const getCoachSessionFromCookies = cache(async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(COACH_COOKIE_NAME)?.value;
  return verifyCoachSession(token);
});

async function refreshAccountForUser(userId: string): Promise<AccountInfo | null> {
  const supabase = createAdminSupabaseClient();
  const { data } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (!data) return null;

  const info: AccountInfo = {
    id: data.id,
    email: data.email,
    full_name: data.full_name || 'Entrenador',
    role: data.role === 'admin' ? 'admin' : 'coach',
    active: data.active !== false,
    plan_status:
      (data.plan_status as AccountInfo['plan_status']) || 'trial',
    trial_ends_at: data.trial_ends_at || null,
  };

  const now = Date.now();
  accountCache.set(userId, {
    data: info,
    freshUntil: now + ACADEMY_FRESH_MS,
    staleUntil: now + ACADEMY_STALE_MS,
  });

  return info;
}

export const fetchAccountForUser = cache(async (userId: string): Promise<AccountInfo | null> => {
  const now = Date.now();
  const cached = accountCache.get(userId);
  if (cached && cached.freshUntil > now) return cached.data;
  if (cached && cached.staleUntil > now) {
    void refreshAccountForUser(userId).catch(() => {});
    return cached.data;
  }
  return refreshAccountForUser(userId);
});

const SUPER_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'mquicanio@gmail.com').trim().toLowerCase();

export function isSuperAdmin(account: Pick<AccountInfo, 'email' | 'role'>): boolean {
  return account.role === 'admin' && account.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function isAccountAccessBlocked(account: AccountInfo): boolean {
  if (isSuperAdmin(account)) return false;
  if (!account.active || account.plan_status === 'suspended') return true;
  if (account.plan_status === 'founder') return false;
  if (account.trial_ends_at) {
    return new Date(account.trial_ends_at).getTime() < Date.now();
  }
  return false;
}

export function getTrialDaysLeft(account: AccountInfo): number | null {
  if (isSuperAdmin(account) || account.plan_status === 'founder') return null;
  if (!account.trial_ends_at) return null;
  const diffMs = new Date(account.trial_ends_at).getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

async function refreshAcademyForUser(userId: string): Promise<Academy | null> {
  const supabase = createAdminSupabaseClient();
  const { data: academy } = await supabase
    .from('academies')
    .select('*')
    .eq('owner_id', userId)
    .maybeSingle();

  if (academy) {
    const now = Date.now();
    academyCache.set(userId, {
      data: academy as Academy,
      freshUntil: now + ACADEMY_FRESH_MS,
      staleUntil: now + ACADEMY_STALE_MS,
    });
    return academy as Academy;
  }
  return null;
}

const fetchAcademyForUser = cache(async (userId: string): Promise<Academy | null> => {
  const now = Date.now();
  const cached = academyCache.get(userId);
  if (cached && cached.freshUntil > now) {
    return cached.data;
  }
  if (cached && cached.staleUntil > now) {
    void refreshAcademyForUser(userId).catch(() => {});
    return cached.data;
  }

  return refreshAcademyForUser(userId);
});

export async function getCoachContextForApi(): Promise<{
  supabase: ReturnType<typeof createAdminSupabaseClient>;
  userId: string;
  email: string;
  account: AccountInfo;
  academy: Academy | null;
} | null> {
  const session = await getCoachSessionFromCookies();
  if (!session) return null;

  const account = await fetchAccountForUser(session.userId);
  if (!account || isAccountAccessBlocked(account)) return null;

  const supabase = createAdminSupabaseClient();
  const academy = await fetchAcademyForUser(session.userId);

  return {
    supabase,
    userId: session.userId,
    email: session.email,
    account,
    academy,
  };
}

export async function requireCoachAcademy(): Promise<{
  supabase: ReturnType<typeof createAdminSupabaseClient>;
  userId: string;
  account: AccountInfo;
  academy: Academy;
}> {
  const session = await getCoachSessionFromCookies();
  if (!session) {
    redirect('/login');
  }

  const account = await fetchAccountForUser(session.userId);
  if (!account) {
    redirect('/login');
  }

  if (isAccountAccessBlocked(account)) {
    redirect('/suscripcion-vencida');
  }

  const academy = await fetchAcademyForUser(session.userId);
  if (!academy) {
    redirect('/onboarding');
  }

  return {
    supabase: createAdminSupabaseClient(),
    userId: session.userId,
    account,
    academy,
  };
}

export async function requireAdminUser(): Promise<{
  supabase: ReturnType<typeof createAdminSupabaseClient>;
  account: AccountInfo;
}> {
  const session = await getCoachSessionFromCookies();
  if (!session) {
    redirect('/login');
  }

  const account = await fetchAccountForUser(session.userId);
  if (!account || !isSuperAdmin(account)) {
    redirect('/hoy');
  }

  return {
    supabase: createAdminSupabaseClient(),
    account,
  };
}

export async function getAdminContextForApi(): Promise<{
  supabase: ReturnType<typeof createAdminSupabaseClient>;
  account: AccountInfo;
} | null> {
  const session = await getCoachSessionFromCookies();
  if (!session) return null;

  const account = await fetchAccountForUser(session.userId);
  if (!account || !isSuperAdmin(account)) return null;

  return {
    supabase: createAdminSupabaseClient(),
    account,
  };
}

/**
 * Genera automáticamente los cobros de la semana en curso para todas las inscripciones
 * semanales activas. Solo se ejecuta una vez al día por academia.
 */
export async function ensureWeeklyChargesForAcademy(
  supabase: ReturnType<typeof createAdminSupabaseClient>,
  academyId: string
) {
  const todayISO = getTodayLimaISO();
  if (weeklyChargesCheckedDay.get(academyId) === todayISO) {
    return;
  }

  const { data: enrollments } = await supabase
    .from('enrollments')
    .select('id, player_id, amount, payment_day_of_week, billing_cycle, status, players!inner(active)')
    .eq('academy_id', academyId)
    .eq('status', 'active')
    .eq('billing_cycle', 'weekly');

  weeklyChargesCheckedDay.set(academyId, todayISO);

  if (!enrollments || enrollments.length === 0) return;

  const rowsToUpsert = enrollments
    .filter((enr) => {
      const p = enr.players as unknown as { active: boolean } | { active: boolean }[];
      return Array.isArray(p) ? p[0]?.active !== false : p?.active !== false;
    })
    .map((enr) => {
      const win = getCurrentWeekWindow(enr.payment_day_of_week || 1, todayISO);
      return {
        academy_id: academyId,
        player_id: enr.player_id,
        enrollment_id: enr.id,
        concept: 'weekly_pack' as const,
        period_label: win.periodLabel,
        period_start: win.periodStart,
        period_end: win.periodEnd,
        due_date: win.dueDate,
        amount: enr.amount,
        status: 'pending' as const,
      };
    });

  if (rowsToUpsert.length === 0) return;

  await supabase.from('payment_charges').upsert(rowsToUpsert, {
    onConflict: 'enrollment_id,period_start',
    ignoreDuplicates: true,
  });
}

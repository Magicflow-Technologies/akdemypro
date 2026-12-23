import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { COACH_COOKIE_NAME, verifyCoachSession } from '@/lib/coach-session';
import { getCurrentBillingWindow, getTodayLimaISO } from '@/lib/dates';
import {
  OWNER_PERMISSIONS,
  normalizePermissions,
  type MemberPermissions,
} from '@/lib/permissions';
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

interface ResolvedAcademyAccess {
  academy: Academy;
  permissions: MemberPermissions;
  ownerAccount: AccountInfo | null;
}

// Caché ligero en memoria del servidor con Stale-While-Revalidate
const academyAccessCache = new Map<
  string,
  { data: ResolvedAcademyAccess; freshUntil: number; staleUntil: number }
>();
const accountCache = new Map<
  string,
  { data: AccountInfo; freshUntil: number; staleUntil: number }
>();
const weeklyChargesCheckedDay = new Map<string, string>(); // academyId -> YYYY-MM-DD
const ACADEMY_FRESH_MS = 60_000;
const ACADEMY_STALE_MS = 10 * 60_000;

export function invalidateAcademyCache(userId?: string) {
  if (userId) {
    academyAccessCache.delete(userId);
  } else {
    academyAccessCache.clear();
  }
}

export function invalidateAllAcademyAccessForAcademy(academyId: string) {
  for (const [uid, entry] of academyAccessCache.entries()) {
    if (entry.data.academy.id === academyId) {
      academyAccessCache.delete(uid);
    }
  }
}

export function invalidateAccountCache(userId: string) {
  accountCache.delete(userId);
  academyAccessCache.delete(userId);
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
    plan_status: (data.plan_status as AccountInfo['plan_status']) || 'trial',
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

async function refreshAcademyAccessForUser(userId: string): Promise<ResolvedAcademyAccess | null> {
  const supabase = createAdminSupabaseClient();

  // 1. Verificar si es dueño directo de una academia
  const { data: ownedAcademy } = await supabase
    .from('academies')
    .select('*')
    .eq('owner_id', userId)
    .maybeSingle();

  if (ownedAcademy) {
    const ownerAcc = await fetchAccountForUser(userId);
    const resolved: ResolvedAcademyAccess = {
      academy: ownedAcademy as Academy,
      permissions: OWNER_PERMISSIONS,
      ownerAccount: ownerAcc,
    };
    const now = Date.now();
    academyAccessCache.set(userId, {
      data: resolved,
      freshUntil: now + ACADEMY_FRESH_MS,
      staleUntil: now + ACADEMY_STALE_MS,
    });
    return resolved;
  }

  // 2. Verificar si es profesor invitado en academy_members
  const { data: membership, error: memErr } = await supabase
    .from('academy_members')
    .select('*')
    .eq('user_id', userId)
    .eq('active', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memErr || !membership) {
    return null;
  }

  const { data: memberAcademy } = await supabase
    .from('academies')
    .select('*')
    .eq('id', membership.academy_id)
    .maybeSingle();

  if (!memberAcademy) return null;

  const ownerAcc = await fetchAccountForUser(memberAcademy.owner_id);
  const isOwner = memberAcademy.owner_id === userId || membership.member_role === 'owner';
  const permissions = normalizePermissions(membership, isOwner);

  const resolved: ResolvedAcademyAccess = {
    academy: memberAcademy as Academy,
    permissions,
    ownerAccount: ownerAcc,
  };

  const now = Date.now();
  academyAccessCache.set(userId, {
    data: resolved,
    freshUntil: now + ACADEMY_FRESH_MS,
    staleUntil: now + ACADEMY_STALE_MS,
  });

  return resolved;
}

const fetchAcademyAccessForUser = cache(
  async (userId: string): Promise<ResolvedAcademyAccess | null> => {
    const now = Date.now();
    const cached = academyAccessCache.get(userId);
    if (cached && cached.freshUntil > now) {
      return cached.data;
    }
    if (cached && cached.staleUntil > now) {
      void refreshAcademyAccessForUser(userId).catch(() => {});
      return cached.data;
    }
    return refreshAcademyAccessForUser(userId);
  }
);

export async function getCoachContextForApi(): Promise<{
  supabase: ReturnType<typeof createAdminSupabaseClient>;
  userId: string;
  email: string;
  account: AccountInfo;
  academy: Academy | null;
  permissions: MemberPermissions;
} | null> {
  const session = await getCoachSessionFromCookies();
  if (!session) return null;

  const account = await fetchAccountForUser(session.userId);
  if (!account || !account.active) return null;

  const access = await fetchAcademyAccessForUser(session.userId);
  const billingAccount = access?.ownerAccount || account;
  if (account.plan_status === 'suspended' || isAccountAccessBlocked(billingAccount)) return null;

  return {
    supabase: createAdminSupabaseClient(),
    userId: session.userId,
    email: session.email,
    account,
    academy: access?.academy || null,
    permissions: access?.permissions || OWNER_PERMISSIONS,
  };
}

export async function requireCoachAcademy(): Promise<{
  supabase: ReturnType<typeof createAdminSupabaseClient>;
  userId: string;
  account: AccountInfo;
  academy: Academy;
  permissions: MemberPermissions;
  billingAccount: AccountInfo;
}> {
  const session = await getCoachSessionFromCookies();
  if (!session) {
    redirect('/login');
  }

  const account = await fetchAccountForUser(session.userId);
  if (!account || !account.active) {
    redirect('/login');
  }

  const access = await fetchAcademyAccessForUser(session.userId);

  if (!access) {
    if (isAccountAccessBlocked(account)) {
      redirect('/suscripcion-vencida');
    }
    redirect('/onboarding');
  }

  // Heredar vigencia del plan de 30 días / suscripción del dueño de la academia
  const billingAccount = access.ownerAccount || account;
  if (account.plan_status === 'suspended' || isAccountAccessBlocked(billingAccount)) {
    redirect('/suscripcion-vencida');
  }

  return {
    supabase: createAdminSupabaseClient(),
    userId: session.userId,
    account,
    academy: access.academy,
    permissions: access.permissions,
    billingAccount,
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
 * Genera automáticamente los cobros del período en curso para todas las inscripciones
 * activas (semanales, quincenales y mensuales). Solo se ejecuta una vez al día por academia.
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
    .select('*, players!inner(active)')
    .eq('academy_id', academyId)
    .eq('status', 'active')
    .in('billing_cycle', ['weekly', 'biweekly', 'monthly']);

  weeklyChargesCheckedDay.set(academyId, todayISO);

  if (!enrollments || enrollments.length === 0) return;

  const rowsToUpsert = enrollments
    .filter((enr) => {
      const p = enr.players as unknown as { active: boolean } | { active: boolean }[];
      return Array.isArray(p) ? p[0]?.active !== false : p?.active !== false;
    })
    .map((enr) => {
      const cycle = (enr.billing_cycle as 'weekly' | 'biweekly' | 'monthly') || 'weekly';
      const win = getCurrentBillingWindow({
        billingCycle: cycle,
        paymentDayOfWeek: enr.payment_day_of_week || 1,
        paymentDayOfMonth: (enr as { payment_day_of_month?: number }).payment_day_of_month || 1,
        referenceISO: todayISO,
      });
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

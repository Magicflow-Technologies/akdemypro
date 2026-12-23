import { requireCoachAcademy } from '@/lib/academy-server';
import { getAcademySnapshot } from '@/lib/academy-snapshot';
import { getTodayLimaISO } from '@/lib/dates';
import {
  AlumnosClient,
  type EnrichedPlayer,
  type GuardianOption,
  type ScheduleOption,
} from '@/components/coach/AlumnosClient';
import type { Guardian } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AlumnosPage({
  searchParams,
}: {
  searchParams: Promise<{ nuevo?: string }>;
}) {
  const params = await searchParams;
  const { academy, permissions } = await requireCoachAcademy();
  const snap = await getAcademySnapshot(academy.id);
  const todayISO = getTodayLimaISO();

  const guardiansMap = new Map(snap.guardians.map((g) => [g.id, g]));
  const playerNameMap = new Map(snap.players.map((p) => [p.id, p.full_name]));
  const playerGuardianMap = new Map<string, Guardian>();
  const childrenByGuardian = new Map<string, string[]>();

  for (const l of snap.guardianLinks) {
    const g = guardiansMap.get(l.guardian_id);
    if (g && !playerGuardianMap.has(l.player_id)) {
      playerGuardianMap.set(l.player_id, g);
    }
    const pName = playerNameMap.get(l.player_id);
    if (pName) {
      const list = childrenByGuardian.get(l.guardian_id) || [];
      list.push(pName);
      childrenByGuardian.set(l.guardian_id, list);
    }
  }

  const enrollmentByPlayer = new Map(snap.enrollments.map((e) => [e.player_id, e]));

  const debtByPlayer = new Map<string, number>();
  for (const ch of snap.charges) {
    if ((ch.status === 'pending' || ch.status === 'partial') && ch.due_date <= todayISO) {
      debtByPlayer.set(ch.player_id, (debtByPlayer.get(ch.player_id) || 0) + Number(ch.amount));
    }
  }

  const players: EnrichedPlayer[] = snap.players.map((p) => {
    const enr = enrollmentByPlayer.get(p.id);
    const g = playerGuardianMap.get(p.id) || null;
    return {
      id: p.id,
      full_name: p.full_name,
      birth_date: p.birth_date,
      category: p.category,
      position: p.position,
      general_goal: p.general_goal ?? null,
      uniform_status: p.uniform_status,
      modality: enr?.modality || 'group',
      billing_cycle: enr?.billing_cycle || 'weekly',
      weekly_amount: permissions.view_fees
        ? Number(enr?.amount || academy.default_weekly_fee)
        : 0,
      payment_day_of_week: enr?.payment_day_of_week || 1,
      payment_day_of_month: enr?.payment_day_of_month || 1,
      overdue_amount: permissions.view_debts ? debtByPlayer.get(p.id) || 0 : 0,
      guardian: g
        ? {
            id: g.id,
            full_name: g.full_name,
            whatsapp_phone: g.whatsapp_phone,
            portal_token: g.portal_token,
            portal_pin: g.portal_pin,
          }
        : null,
    };
  });

  const guardianOptions: GuardianOption[] = snap.guardians.map((g) => ({
    id: g.id,
    full_name: g.full_name,
    whatsapp_phone: g.whatsapp_phone,
    portal_token: g.portal_token,
    portal_pin: g.portal_pin,
    childrenNames: childrenByGuardian.get(g.id) || [],
  }));

  const scheduleOptions: ScheduleOption[] = snap.schedules.map((s) => ({
    id: s.id,
    title: s.title,
    day_of_week: s.day_of_week,
    start_time: s.start_time,
    modality: s.modality,
  }));

  return (
    <AlumnosClient
      academy={academy}
      permissions={permissions}
      players={players}
      guardians={guardianOptions}
      schedules={scheduleOptions}
      autoOpenNew={params.nuevo === '1'}
    />
  );
}

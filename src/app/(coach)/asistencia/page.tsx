import { redirect } from 'next/navigation';
import { requireCoachAcademy } from '@/lib/academy-server';
import { getAcademySnapshot } from '@/lib/academy-snapshot';
import { getTodayLimaISO } from '@/lib/dates';
import { AsistenciaClient } from '@/components/coach/AsistenciaClient';

export const dynamic = 'force-dynamic';

export default async function AsistenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ scheduleId?: string; sessionId?: string }>;
}) {
  const params = await searchParams;
  const { academy, permissions } = await requireCoachAcademy();
  if (!permissions.manage_attendance) {
    redirect('/hoy');
  }
  const snap = await getAcademySnapshot(academy.id);
  const todayISO = getTodayLimaISO();

  return (
    <AsistenciaClient
      academyId={academy.id}
      sport={academy.sport}
      todayISO={todayISO}
      initialScheduleId={params.scheduleId || null}
      initialSessionId={params.sessionId || null}
      players={snap.players.map((p) => ({
        id: p.id,
        full_name: p.full_name,
        category: p.category,
      }))}
      schedules={snap.schedules}
      recentSessions={snap.recentSessions}
      routines={snap.routines.map((r) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        age_group: r.age_group,
      }))}
    />
  );
}

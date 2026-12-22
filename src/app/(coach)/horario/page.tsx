import { requireCoachAcademy } from '@/lib/academy-server';
import { getAcademySnapshot } from '@/lib/academy-snapshot';
import { HorarioClient } from '@/components/coach/HorarioClient';

export const dynamic = 'force-dynamic';

export default async function HorarioPage() {
  const { academy, permissions } = await requireCoachAcademy();
  const snap = await getAcademySnapshot(academy.id);

  return (
    <HorarioClient
      academy={academy}
      permissions={permissions}
      schedules={snap.schedules}
      routines={snap.routines}
      players={snap.players.map((p) => ({
        id: p.id,
        full_name: p.full_name,
        category: p.category,
      }))}
    />
  );
}

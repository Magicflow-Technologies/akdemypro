import { notFound } from 'next/navigation';
import { requireCoachAcademy } from '@/lib/academy-server';
import { PlayerDetailClient } from '@/components/coach/PlayerDetailClient';
import type {
  Player,
  Guardian,
  Enrollment,
  PaymentCharge,
  PaymentRecord,
  EvaluationRecord,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, academy, permissions } = await requireCoachAcademy();

  const [playerRes, linksRes, enrRes, attRes, chargesRes, paymentsRes, evalsRes, schedulesRes] =
    await Promise.all([
      supabase
        .from('players')
        .select('*')
        .eq('id', id)
        .eq('academy_id', academy.id)
        .maybeSingle(),
      supabase
        .from('guardian_players')
        .select('guardians(*)')
        .eq('player_id', id),
      supabase
        .from('enrollments')
        .select('*')
        .eq('player_id', id)
        .eq('academy_id', academy.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('attendance')
        .select('id, status, note, sessions(session_date, title, routine_tag)')
        .eq('player_id', id)
        .eq('academy_id', academy.id)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('payment_charges')
        .select('*')
        .eq('player_id', id)
        .eq('academy_id', academy.id)
        .order('due_date', { ascending: false })
        .limit(20),
      supabase
        .from('payments')
        .select('*')
        .eq('player_id', id)
        .eq('academy_id', academy.id)
        .order('paid_at', { ascending: false })
        .limit(20),
      supabase
        .from('evaluations')
        .select('*')
        .eq('player_id', id)
        .eq('academy_id', academy.id)
        .order('evaluated_at', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('schedule_players')
        .select('training_schedules(id, title, day_of_week, start_time, end_time, modality)')
        .eq('player_id', id),
    ]);

  if (!playerRes.data) {
    notFound();
  }

  const guardianRaw = linksRes.data?.[0]?.guardians as unknown as Guardian | Guardian[] | null;
  const guardian = Array.isArray(guardianRaw) ? guardianRaw[0] || null : guardianRaw || null;

  const attendance = (attRes.data || []).map((a) => {
    const sess = a.sessions as unknown as
      | { session_date: string; title: string; routine_tag: string | null }
      | { session_date: string; title: string; routine_tag: string | null }[]
      | null;
    const single = Array.isArray(sess) ? sess[0] : sess;
    return {
      id: a.id,
      status: a.status as 'present' | 'absent' | 'excused',
      note: a.note,
      session_date: single?.session_date || '',
      title: single?.title || 'Entrenamiento',
      routine_tag: single?.routine_tag || null,
    };
  });

  const schedules = (schedulesRes.data || [])
    .map((row) => {
      const ts = row.training_schedules as unknown as
        | {
            id: string;
            title: string;
            day_of_week: number;
            start_time: string;
            end_time: string;
            modality: string;
          }
        | null;
      return ts;
    })
    .filter(Boolean) as {
    id: string;
    title: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    modality: string;
  }[];

  return (
    <PlayerDetailClient
      academy={academy}
      permissions={permissions}
      player={playerRes.data as Player}
      guardian={guardian}
      enrollment={(enrRes.data as Enrollment | null) || null}
      attendance={permissions.manage_attendance ? attendance : []}
      charges={
        permissions.view_debts || permissions.register_payments
          ? ((chargesRes.data as PaymentCharge[]) || [])
          : []
      }
      payments={permissions.view_revenue ? ((paymentsRes.data as PaymentRecord[]) || []) : []}
      evaluations={(evalsRes.data as EvaluationRecord[]) || []}
      schedules={schedules}
    />
  );
}

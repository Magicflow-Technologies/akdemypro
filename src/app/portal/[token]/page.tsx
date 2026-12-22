import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { PORTAL_COOKIE_NAME, verifyPortalSession } from '@/lib/portal-auth';
import { getTodayLimaISO } from '@/lib/dates';
import { PortalPinGate } from '@/components/portal/PortalPinGate';
import { PortalDashboard, type PortalPlayerBundle } from '@/components/portal/PortalDashboard';
import type { EvaluationRecord, UniformStatus } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function FamilyPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminSupabaseClient();

  const { data: guardian } = await admin
    .from('guardians')
    .select(
      'id, academy_id, full_name, portal_token, academies(name, coach_name, whatsapp_phone, yape_number, plin_number, payment_holder_name)'
    )
    .eq('portal_token', token)
    .maybeSingle();

  if (!guardian) {
    notFound();
  }

  const academyRaw = guardian.academies as unknown as
    | {
        name: string;
        coach_name: string;
        whatsapp_phone: string | null;
        yape_number: string | null;
        plin_number: string | null;
        payment_holder_name: string | null;
      }
    | {
        name: string;
        coach_name: string;
        whatsapp_phone: string | null;
        yape_number: string | null;
        plin_number: string | null;
        payment_holder_name: string | null;
      }[]
    | null;
  const academy = Array.isArray(academyRaw) ? academyRaw[0] : academyRaw;

  if (!academy) {
    notFound();
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(PORTAL_COOKIE_NAME)?.value;
  const verified = verifyPortalSession(sessionCookie, token);

  if (!verified || verified.guardianId !== guardian.id) {
    return (
      <PortalPinGate
        token={token}
        academyName={academy.name}
        coachName={academy.coach_name}
      />
    );
  }

  // Sesión verificada: cargar solo los hijos de esta familia
  const { data: links } = await admin
    .from('guardian_players')
    .select('player_id')
    .eq('guardian_id', guardian.id);

  const playerIds = (links || []).map((l) => l.player_id);

  if (playerIds.length === 0) {
    return (
      <PortalDashboard
        academy={academy}
        guardianName={guardian.full_name}
        todayISO={getTodayLimaISO()}
        players={[]}
      />
    );
  }

  const [playersRes, enrRes, schedRes, attRes, evalRes, chargesRes, paymentsRes] =
    await Promise.all([
      admin
        .from('players')
        .select('*')
        .in('id', playerIds)
        .eq('active', true)
        .order('full_name'),
      admin
        .from('enrollments')
        .select('player_id, amount, payment_day_of_week')
        .in('player_id', playerIds)
        .eq('status', 'active'),
      admin
        .from('schedule_players')
        .select('player_id, training_schedules(id, title, day_of_week, start_time, end_time, location)')
        .in('player_id', playerIds),
      admin
        .from('attendance')
        .select('id, player_id, status, sessions(session_date, title)')
        .in('player_id', playerIds)
        .order('created_at', { ascending: false })
        .limit(40),
      admin
        .from('evaluations')
        .select('*')
        .in('player_id', playerIds)
        .order('evaluated_at', { ascending: false })
        .order('created_at', { ascending: false }),
      admin
        .from('payment_charges')
        .select('id, player_id, concept, period_label, due_date, amount, status')
        .in('player_id', playerIds)
        .order('due_date', { ascending: false })
        .limit(30),
      admin
        .from('payments')
        .select('id, player_id, amount, method, paid_at')
        .in('player_id', playerIds)
        .order('paid_at', { ascending: false })
        .limit(20),
    ]);

  const bundles: PortalPlayerBundle[] = (playersRes.data || []).map((p) => {
    const enr = (enrRes.data || []).find((e) => e.player_id === p.id);
    const pSchedules = (schedRes.data || [])
      .filter((r) => r.player_id === p.id)
      .map((r) => {
        const ts = r.training_schedules as unknown as
          | {
              id: string;
              title: string;
              day_of_week: number;
              start_time: string;
              end_time: string;
              location: string | null;
            }
          | null;
        return ts;
      })
      .filter(Boolean) as PortalPlayerBundle['schedules'];

    const pAttendance = (attRes.data || [])
      .filter((a) => a.player_id === p.id)
      .map((a) => {
        const sess = a.sessions as unknown as
          | { session_date: string; title: string }
          | { session_date: string; title: string }[]
          | null;
        const single = Array.isArray(sess) ? sess[0] : sess;
        return {
          id: a.id,
          status: a.status as 'present' | 'absent' | 'excused',
          session_date: single?.session_date || '',
          title: single?.title || 'Entrenamiento',
        };
      });

    return {
      id: p.id,
      full_name: p.full_name,
      birth_date: p.birth_date,
      category: p.category,
      position: p.position,
      dominant_foot: p.dominant_foot,
      height_cm: p.height_cm ?? null,
      weight_kg: p.weight_kg ?? null,
      uniform_size: p.uniform_size,
      uniform_status: p.uniform_status as UniformStatus,
      weekly_amount: enr ? Number(enr.amount) : null,
      payment_day_of_week: enr?.payment_day_of_week ?? null,
      schedules: pSchedules,
      attendance: pAttendance,
      evaluations: ((evalRes.data || []) as EvaluationRecord[]).filter(
        (ev) => ev.player_id === p.id
      ),
      charges: (chargesRes.data || [])
        .filter((c) => c.player_id === p.id)
        .map((c) => ({ ...c, amount: Number(c.amount) })),
      payments: (paymentsRes.data || [])
        .filter((pay) => pay.player_id === p.id)
        .map((pay) => ({ ...pay, amount: Number(pay.amount) })),
    };
  });

  return (
    <PortalDashboard
      academy={academy}
      guardianName={guardian.full_name}
      todayISO={getTodayLimaISO()}
      players={bundles}
    />
  );
}

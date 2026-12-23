import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { PORTAL_COOKIE_NAME, verifyPortalSession } from '@/lib/portal-auth';
import { getTodayLimaISO } from '@/lib/dates';
import { generateAndSaveMonthlyReport } from '@/lib/monthly-report-generator';
import { PortalPinGate } from '@/components/portal/PortalPinGate';
import { PortalDashboard, type PortalPlayerBundle } from '@/components/portal/PortalDashboard';
import type { EvaluationRecord, PlayerMonthlyReport, UniformStatus } from '@/types/database';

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
    .select('id, academy_id, full_name, portal_token, academies(*)')
    .eq('portal_token', token)
    .maybeSingle();

  if (!guardian) {
    notFound();
  }

  const academyRaw = guardian.academies as unknown as
    | {
        id: string;
        name: string;
        coach_name: string;
        sport?: 'futbol' | 'voley';
        whatsapp_phone: string | null;
        yape_number: string | null;
        plin_number: string | null;
        payment_holder_name: string | null;
        auto_monthly_reports?: boolean;
      }
    | {
        id: string;
        name: string;
        coach_name: string;
        sport?: 'futbol' | 'voley';
        whatsapp_phone: string | null;
        yape_number: string | null;
        plin_number: string | null;
        payment_holder_name: string | null;
        auto_monthly_reports?: boolean;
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

  const todayISO = getTodayLimaISO();
  const currentMonthKey = todayISO.slice(0, 7);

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
        todayISO={todayISO}
        players={[]}
      />
    );
  }

  const [
    playersRes,
    enrRes,
    schedRes,
    attRes,
    routinesRes,
    evalRes,
    reportsRes,
    chargesRes,
    paymentsRes,
  ] = await Promise.all([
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
      .select('id, player_id, status, sessions(*)')
      .in('player_id', playerIds)
      .order('created_at', { ascending: false })
      .limit(200),
    admin.from('routines').select('id, title').eq('academy_id', academy.id),
    admin
      .from('evaluations')
      .select('*')
      .in('player_id', playerIds)
      .order('evaluated_at', { ascending: false })
      .order('created_at', { ascending: false }),
    admin
      .from('player_monthly_reports')
      .select(
        'id, academy_id, player_id, month_key, projection_level, projection_title, parent_summary, strengths, focus_areas, metrics_snapshot, generated_at, updated_at'
      )
      .in('player_id', playerIds)
      .order('month_key', { ascending: false }),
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

  const routineTitleById = new Map<string, string>(
    (routinesRes.error ? [] : routinesRes.data || []).map((r) => [r.id, r.title])
  );

  // Nunca exponer coach_private_note al portal de padres
  let allReports: PlayerMonthlyReport[] = reportsRes.error
    ? []
    : (reportsRes.data || []).map((r) => ({
        ...(r as Omit<PlayerMonthlyReport, 'coach_private_note'>),
        coach_private_note: null,
      }));

  // Si la academia activó generación automática mensual, crear el reporte del mes actual si falta
  if (academy.auto_monthly_reports && !reportsRes.error) {
    const missingIds = (playersRes.data || [])
      .map((p) => p.id)
      .filter((pid) => {
        const hasRep = allReports.some((r) => r.player_id === pid && r.month_key === currentMonthKey);
        if (hasRep) return false;
        const hasEval = (evalRes.data || []).some((e) => e.player_id === pid);
        const hasAtt = (attRes.data || []).some((a) => a.player_id === pid);
        return hasEval || hasAtt;
      });

    if (missingIds.length > 0) {
      const autoGenerated = await Promise.all(
        missingIds.map((pid) =>
          generateAndSaveMonthlyReport({
            supabase: admin,
            academy,
            playerId: pid,
            monthKey: currentMonthKey,
          })
        )
      );
      for (const res of autoGenerated) {
        if ('report' in res) {
          allReports = [{ ...res.report, coach_private_note: null }, ...allReports];
        }
      }
    }
  }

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
          | {
              session_date: string;
              title: string;
              routine_tag?: string | null;
              routine_id?: string | null;
              focus_tags?: string[] | null;
            }
          | {
              session_date: string;
              title: string;
              routine_tag?: string | null;
              routine_id?: string | null;
              focus_tags?: string[] | null;
            }[]
          | null;
        const single = Array.isArray(sess) ? sess[0] : sess;
        return {
          id: a.id,
          status: a.status as 'present' | 'absent' | 'excused',
          session_date: single?.session_date || '',
          title: single?.title || 'Entrenamiento',
          routine_tag: single?.routine_tag || null,
          routine_title: single?.routine_id
            ? routineTitleById.get(single.routine_id) || null
            : null,
          focus_tags: Array.isArray(single?.focus_tags) ? single.focus_tags : [],
        };
      })
      .sort((a, b) => b.session_date.localeCompare(a.session_date));

    return {
      id: p.id,
      full_name: p.full_name,
      birth_date: p.birth_date,
      category: p.category,
      position: p.position,
      dominant_foot: p.dominant_foot,
      height_cm: p.height_cm ?? null,
      weight_kg: p.weight_kg ?? null,
      general_goal: p.general_goal ?? null,
      uniform_size: p.uniform_size,
      uniform_status: p.uniform_status as UniformStatus,
      weekly_amount: enr ? Number(enr.amount) : null,
      payment_day_of_week: enr?.payment_day_of_week ?? null,
      schedules: pSchedules,
      attendance: pAttendance,
      evaluations: ((evalRes.data || []) as EvaluationRecord[]).filter(
        (ev) => ev.player_id === p.id
      ),
      monthlyReports: allReports.filter((r) => r.player_id === p.id),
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
      todayISO={todayISO}
      players={bundles}
    />
  );
}

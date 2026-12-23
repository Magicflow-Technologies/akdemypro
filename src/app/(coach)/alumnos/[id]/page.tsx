import { notFound } from 'next/navigation';
import { requireCoachAcademy } from '@/lib/academy-server';
import { getTodayLimaISO } from '@/lib/dates';
import {
  generateAndSaveMonthlyReport,
  loadPlayerAttendanceWithTopics,
} from '@/lib/monthly-report-generator';
import { PlayerDetailClient } from '@/components/coach/PlayerDetailClient';
import type {
  Player,
  Guardian,
  Enrollment,
  PaymentCharge,
  PaymentRecord,
  EvaluationRecord,
  PlayerMonthlyReport,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, academy, permissions } = await requireCoachAcademy();
  const todayISO = getTodayLimaISO();
  const currentMonthKey = todayISO.slice(0, 7);

  const [
    playerRes,
    linksRes,
    enrRes,
    attendance,
    chargesRes,
    paymentsRes,
    evalsRes,
    schedulesRes,
    reportsRes,
  ] = await Promise.all([
    supabase
      .from('players')
      .select('*')
      .eq('id', id)
      .eq('academy_id', academy.id)
      .maybeSingle(),
    supabase.from('guardian_players').select('guardians(*)').eq('player_id', id),
    supabase
      .from('enrollments')
      .select('*')
      .eq('player_id', id)
      .eq('academy_id', academy.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    loadPlayerAttendanceWithTopics(supabase, academy.id, id),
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
    supabase
      .from('player_monthly_reports')
      .select('*')
      .eq('player_id', id)
      .eq('academy_id', academy.id)
      .order('month_key', { ascending: false })
      .limit(12),
  ]);

  if (!playerRes.data) {
    notFound();
  }

  const evaluations = (evalsRes.data as EvaluationRecord[]) || [];
  let monthlyReports: PlayerMonthlyReport[] = reportsRes.error
    ? []
    : ((reportsRes.data as PlayerMonthlyReport[]) || []);

  // Generación automática mensual si la academia tiene activado auto_monthly_reports
  if (
    academy.auto_monthly_reports &&
    !reportsRes.error &&
    !monthlyReports.some((r) => r.month_key === currentMonthKey) &&
    (evaluations.length > 0 || attendance.length > 0)
  ) {
    const autoRes = await generateAndSaveMonthlyReport({
      supabase,
      academy,
      playerId: id,
      monthKey: currentMonthKey,
    });
    if ('report' in autoRes) {
      monthlyReports = [autoRes.report, ...monthlyReports];
    }
  }

  const guardianRaw = linksRes.data?.[0]?.guardians as unknown as Guardian | Guardian[] | null;
  const guardian = Array.isArray(guardianRaw) ? guardianRaw[0] || null : guardianRaw || null;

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
      todayISO={todayISO}
      player={playerRes.data as Player}
      guardian={guardian}
      enrollment={(enrRes.data as Enrollment) || null}
      attendance={attendance}
      charges={permissions.view_debts || permissions.register_payments ? ((chargesRes.data as PaymentCharge[]) || []) : []}
      payments={permissions.view_revenue ? ((paymentsRes.data as PaymentRecord[]) || []) : []}
      evaluations={evaluations}
      monthlyReports={monthlyReports}
      schedules={schedules}
    />
  );
}

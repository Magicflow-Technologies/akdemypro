import { requireCoachAcademy } from '@/lib/academy-server';
import { getAcademySnapshot } from '@/lib/academy-snapshot';
import { getIsoDayOfWeek, getTodayLimaISO, daysBetween } from '@/lib/dates';
import {
  HoyClient,
  type HoyAlertItem,
  type HoyScheduleItem,
  type PendingEvalPlayer,
} from '@/components/coach/HoyClient';
import type { EvaluationRecord } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function HoyPage() {
  const { academy, account, permissions } = await requireCoachAcademy();
  const snap = await getAcademySnapshot(academy.id);

  const todayISO = getTodayLimaISO();
  const todayDow = getIsoDayOfWeek(todayISO);

  const playerMap = new Map(snap.players.map((p) => [p.id, p]));
  const guardianMap = new Map(snap.guardians.map((g) => [g.id, g]));

  const guardianByPlayer = new Map<
    string,
    { id: string; full_name: string; whatsapp_phone: string; portal_token: string }
  >();
  for (const link of snap.guardianLinks) {
    const g = guardianMap.get(link.guardian_id);
    if (g && !guardianByPlayer.has(link.player_id)) {
      guardianByPlayer.set(link.player_id, {
        id: g.id,
        full_name: g.full_name,
        whatsapp_phone: g.whatsapp_phone,
        portal_token: g.portal_token,
      });
    }
  }

  const canSeeAlerts = permissions.view_debts || permissions.register_payments;
  const alerts: HoyAlertItem[] = canSeeAlerts
    ? snap.charges
        .filter((c) => (c.status === 'pending' || c.status === 'partial') && c.due_date <= todayISO)
        .sort((a, b) => a.due_date.localeCompare(b.due_date))
        .map((c) => ({
          chargeId: c.id,
          playerId: c.player_id,
          playerName: playerMap.get(c.player_id)?.full_name || 'Alumno',
          concept: c.concept,
          periodLabel: c.period_label,
          dueDate: c.due_date,
          daysOverdue: Math.max(0, daysBetween(c.due_date, todayISO)),
          amount: Number(c.amount),
          guardian: guardianByPlayer.get(c.player_id) || null,
        }))
    : [];

  const sessionsToday = snap.recentSessions.filter((s) => s.session_date === todayISO);
  const takenScheduleIds = new Set(sessionsToday.map((s) => s.schedule_id).filter(Boolean));

  const todaySchedules: HoyScheduleItem[] = snap.schedules
    .filter((s) => s.day_of_week === todayDow)
    .map((s) => {
      const existingSession = sessionsToday.find((sess) => sess.schedule_id === s.id);
      return {
        id: s.id,
        title: s.title,
        modality: s.modality,
        startTime: s.start_time,
        endTime: s.end_time,
        location: s.location,
        playerCount: s.playerIds.length,
        attendanceTaken: takenScheduleIds.has(s.id),
        sessionId: existingSession?.id || null,
      };
    });

  const latestEvalByPlayer = new Map<string, EvaluationRecord>();
  for (const ev of snap.evaluations) {
    if (!latestEvalByPlayer.has(ev.player_id)) {
      latestEvalByPlayer.set(ev.player_id, ev);
    }
  }

  const pendingEvals: PendingEvalPlayer[] = [];
  let evaluatedRecentlyCount = 0;

  for (const pl of snap.players) {
    const lastEv = latestEvalByPlayer.get(pl.id) || null;
    const daysSince = lastEv ? daysBetween(lastEv.evaluated_at, todayISO) : 999;
    if (daysSince < 14) {
      evaluatedRecentlyCount++;
    } else {
      pendingEvals.push({
        playerId: pl.id,
        playerName: pl.full_name,
        lastEvaluatedAt: lastEv?.evaluated_at || null,
        lastEvaluation: lastEv,
        guardian: guardianByPlayer.get(pl.id) || null,
      });
    }
  }

  return (
    <HoyClient
      academy={academy}
      coachDisplayName={account.full_name}
      permissions={permissions}
      todayISO={todayISO}
      todayDow={todayDow}
      alerts={alerts}
      todaySchedules={todaySchedules}
      totalActivePlayers={snap.players.length}
      evaluatedRecentlyCount={evaluatedRecentlyCount}
      pendingEvals={pendingEvals}
    />
  );
}

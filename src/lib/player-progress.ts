import type { AttendanceStatus, EvaluationRecord } from '@/types/database';
import { capitalizeFirst } from '@/lib/format';

export const QUICK_FOCUS_TAGS = [
  'Técnica',
  'Definición',
  'Control y pase',
  'Físico',
  'Táctica',
  'Arquero',
  'Partido',
  'Calentamiento',
] as const;

export interface PlayerSessionAttendance {
  id: string;
  status: AttendanceStatus;
  note?: string | null;
  session_date: string;
  title: string;
  routine_tag?: string | null;
  routine_title?: string | null;
  focus_tags?: string[] | null;
}

export interface WorkedTopicCount {
  label: string;
  count: number;
}

export interface MonthlyProgressSummary {
  monthKey: string; // YYYY-MM
  monthLabel: string; // "Dic 2026"
  shortLabel: string; // "Dic"
  sessionsTotal: number;
  presentCount: number;
  absentCount: number;
  excusedCount: number;
  attendancePct: number | null;
  workedTopics: WorkedTopicCount[];
  evalCount: number;
  avgTechnique: number | null;
  avgPhysical: number | null;
  avgTactics: number | null;
  avgAttitude: number | null;
  avgOverall: number | null;
  deltaTechnique: number | null;
  deltaPhysical: number | null;
  deltaTactics: number | null;
  deltaAttitude: number | null;
  deltaOverall: number | null;
  trendStatus: 'subio' | 'estable' | 'bajo' | 'inicio';
  comparedAgainstLabel: string | null;
}

export interface PlayerProgressAnalytics {
  months: MonthlyProgressSummary[]; // Ordenados de más reciente a más antiguo
  timeline: MonthlyProgressSummary[]; // Últimos 6 meses con evaluaciones (cronológico)
  historicalStartAvg: number | null;
  historicalCurrentAvg: number | null;
  historicalDelta: number | null;
  totalPresentSessions: number;
  totalSessions: number;
  overallAttendancePct: number | null;
}

const MONTHS_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const MONTHS_FULL_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function formatMonthKeyLabel(monthKey: string, full = false): string {
  const [yStr, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${full ? MONTHS_FULL_ES[idx] : MONTHS_ES[idx]} ${yStr}`;
}

export function formatMonthShort(monthKey: string): string {
  const [, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return MONTHS_ES[idx];
}

export function roundHalf(val: number): number {
  return Math.round(val * 2) / 2;
}

export function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

export function clampHalfScore(val: unknown, fallback = 6): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(10, Math.max(1, n));
  return roundHalf(clamped);
}

export function evalOverall(ev: Pick<EvaluationRecord, 'technique' | 'physical' | 'tactics' | 'attitude'>): number {
  return roundOne(
    (Number(ev.technique) + Number(ev.physical) + Number(ev.tactics) + Number(ev.attitude)) / 4
  );
}

export function extractSessionTopics(s: {
  focus_tags?: string[] | null;
  routine_title?: string | null;
  routine_tag?: string | null;
}): string[] {
  const out: string[] = [];
  const seen = new Set<string>();

  const pushTopic = (raw: string | null | undefined) => {
    const clean = capitalizeFirst(raw);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  };

  if (Array.isArray(s.focus_tags)) {
    for (const tag of s.focus_tags) pushTopic(tag);
  }
  if (s.routine_title) pushTopic(s.routine_title);
  if (s.routine_tag) {
    for (const part of s.routine_tag.split(/[,·|/]+/)) {
      pushTopic(part);
    }
  }
  return out;
}

export function computePlayerProgressAnalytics(
  evaluations: EvaluationRecord[],
  attendance: PlayerSessionAttendance[],
  currentMonthKey: string
): PlayerProgressAnalytics {
  const monthSet = new Set<string>([currentMonthKey]);

  const evalsByMonth = new Map<string, EvaluationRecord[]>();
  const sortedEvalsAsc = [...evaluations].sort((a, b) =>
    `${a.evaluated_at}-${a.created_at}`.localeCompare(`${b.evaluated_at}-${b.created_at}`)
  );

  for (const ev of sortedEvalsAsc) {
    const mk = ev.evaluated_at.slice(0, 7);
    if (mk.length === 7) {
      monthSet.add(mk);
      const list = evalsByMonth.get(mk) || [];
      list.push(ev);
      evalsByMonth.set(mk, list);
    }
  }

  const attByMonth = new Map<string, PlayerSessionAttendance[]>();
  for (const a of attendance) {
    const mk = (a.session_date || '').slice(0, 7);
    if (mk.length === 7) {
      monthSet.add(mk);
      const list = attByMonth.get(mk) || [];
      list.push(a);
      attByMonth.set(mk, list);
    }
  }

  const orderedMonthKeysAsc = Array.from(monthSet).sort((a, b) => a.localeCompare(b));

  const summariesAsc: MonthlyProgressSummary[] = [];
  let prevEvaluatedMonth: MonthlyProgressSummary | null = null;

  for (const mk of orderedMonthKeysAsc) {
    const mAtt = attByMonth.get(mk) || [];
    const presentCount = mAtt.filter((a) => a.status === 'present').length;
    const absentCount = mAtt.filter((a) => a.status === 'absent').length;
    const excusedCount = mAtt.filter((a) => a.status === 'excused').length;
    const sessionsTotal = mAtt.length;
    const attendancePct =
      sessionsTotal > 0 ? Math.round((presentCount / sessionsTotal) * 100) : null;

    const topicCounts = new Map<string, number>();
    for (const a of mAtt) {
      if (a.status !== 'present') continue;
      const topics = extractSessionTopics(a);
      for (const t of topics) {
        topicCounts.set(t, (topicCounts.get(t) || 0) + 1);
      }
    }
    const workedTopics: WorkedTopicCount[] = Array.from(topicCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const mEvals = evalsByMonth.get(mk) || [];
    let avgTechnique: number | null = null;
    let avgPhysical: number | null = null;
    let avgTactics: number | null = null;
    let avgAttitude: number | null = null;
    let avgOverall: number | null = null;

    if (mEvals.length > 0) {
      avgTechnique = roundOne(
        mEvals.reduce((s, e) => s + Number(e.technique), 0) / mEvals.length
      );
      avgPhysical = roundOne(
        mEvals.reduce((s, e) => s + Number(e.physical), 0) / mEvals.length
      );
      avgTactics = roundOne(
        mEvals.reduce((s, e) => s + Number(e.tactics), 0) / mEvals.length
      );
      avgAttitude = roundOne(
        mEvals.reduce((s, e) => s + Number(e.attitude), 0) / mEvals.length
      );
      avgOverall = roundOne((avgTechnique + avgPhysical + avgTactics + avgAttitude) / 4);
    }

    let deltaTechnique: number | null = null;
    let deltaPhysical: number | null = null;
    let deltaTactics: number | null = null;
    let deltaAttitude: number | null = null;
    let deltaOverall: number | null = null;
    let comparedAgainstLabel: string | null = null;

    if (avgOverall !== null && prevEvaluatedMonth && prevEvaluatedMonth.avgOverall !== null) {
      deltaTechnique = roundOne(avgTechnique! - prevEvaluatedMonth.avgTechnique!);
      deltaPhysical = roundOne(avgPhysical! - prevEvaluatedMonth.avgPhysical!);
      deltaTactics = roundOne(avgTactics! - prevEvaluatedMonth.avgTactics!);
      deltaAttitude = roundOne(avgAttitude! - prevEvaluatedMonth.avgAttitude!);
      deltaOverall = roundOne(avgOverall - prevEvaluatedMonth.avgOverall);
      comparedAgainstLabel = prevEvaluatedMonth.monthLabel;
    } else if (mEvals.length >= 2) {
      // Primer mes con múltiples evaluaciones: compara última vs primera del mismo mes
      const firstEv = mEvals[0];
      const lastEv = mEvals[mEvals.length - 1];
      deltaTechnique = roundOne(Number(lastEv.technique) - Number(firstEv.technique));
      deltaPhysical = roundOne(Number(lastEv.physical) - Number(firstEv.physical));
      deltaTactics = roundOne(Number(lastEv.tactics) - Number(firstEv.tactics));
      deltaAttitude = roundOne(Number(lastEv.attitude) - Number(firstEv.attitude));
      deltaOverall = roundOne(evalOverall(lastEv) - evalOverall(firstEv));
      comparedAgainstLabel = 'inicio de mes';
    }

    let trendStatus: MonthlyProgressSummary['trendStatus'] = 'inicio';
    if (deltaOverall !== null) {
      if (deltaOverall >= 0.2) trendStatus = 'subio';
      else if (deltaOverall <= -0.2) trendStatus = 'bajo';
      else trendStatus = 'estable';
    }

    const summary: MonthlyProgressSummary = {
      monthKey: mk,
      monthLabel: formatMonthKeyLabel(mk),
      shortLabel: formatMonthShort(mk),
      sessionsTotal,
      presentCount,
      absentCount,
      excusedCount,
      attendancePct,
      workedTopics,
      evalCount: mEvals.length,
      avgTechnique,
      avgPhysical,
      avgTactics,
      avgAttitude,
      avgOverall,
      deltaTechnique,
      deltaPhysical,
      deltaTactics,
      deltaAttitude,
      deltaOverall,
      trendStatus,
      comparedAgainstLabel,
    };

    summariesAsc.push(summary);
    if (avgOverall !== null) {
      prevEvaluatedMonth = summary;
    }
  }

  const timeline = summariesAsc.filter((m) => m.avgOverall !== null).slice(-6);
  const historicalStartAvg = sortedEvalsAsc.length > 0 ? evalOverall(sortedEvalsAsc[0]) : null;
  const historicalCurrentAvg =
    sortedEvalsAsc.length > 0 ? evalOverall(sortedEvalsAsc[sortedEvalsAsc.length - 1]) : null;
  const historicalDelta =
    historicalStartAvg !== null && historicalCurrentAvg !== null && sortedEvalsAsc.length >= 2
      ? roundOne(historicalCurrentAvg - historicalStartAvg)
      : null;

  const totalPresentSessions = attendance.filter((a) => a.status === 'present').length;
  const totalSessions = attendance.length;
  const overallAttendancePct =
    totalSessions > 0 ? Math.round((totalPresentSessions / totalSessions) * 100) : null;

  return {
    months: [...summariesAsc].reverse(),
    timeline,
    historicalStartAvg,
    historicalCurrentAvg,
    historicalDelta,
    totalPresentSessions,
    totalSessions,
    overallAttendancePct,
  };
}

import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { ensureWeeklyChargesForAcademy } from '@/lib/academy-server';
import type {
  AttendanceStatus,
  EvaluationRecord,
  ExpenseRecord,
  Guardian,
  PaymentCharge,
  PaymentRecord,
  Player,
  Enrollment,
  RoutineRecord,
} from '@/types/database';

export interface SnapshotSchedule {
  id: string;
  title: string;
  modality: 'group' | 'private';
  day_of_week: number;
  start_time: string;
  end_time: string;
  location: string | null;
  playerIds: string[];
}

export interface SnapshotSession {
  id: string;
  schedule_id: string | null;
  session_date: string;
  title: string;
  modality: 'group' | 'private';
  notes: string | null;
  routine_tag: string | null;
  routine_id?: string | null;
  focus_tags?: string[];
  attendance: { player_id: string; status: AttendanceStatus; note: string | null }[];
}

export interface AcademySnapshot {
  players: Player[];
  guardians: Guardian[];
  guardianLinks: { guardian_id: string; player_id: string }[];
  enrollments: Enrollment[];
  schedules: SnapshotSchedule[];
  recentSessions: SnapshotSession[];
  charges: PaymentCharge[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  evaluations: EvaluationRecord[];
  routines: RoutineRecord[];
}

const SNAPSHOT_FRESH_MS = 60_000; // 60s fresco
const SNAPSHOT_STALE_MAX_MS = 10 * 60_000; // Hasta 10 min servible al instante mientras refresca en segundo plano
const snapshotCache = new Map<
  string,
  { data: AcademySnapshot; freshUntil: number; staleUntil: number }
>();
const inflightMap = new Map<string, Promise<AcademySnapshot>>();

export function invalidateAcademySnapshot(academyId: string) {
  snapshotCache.delete(academyId);
}

function fetchAndStoreSnapshot(academyId: string): Promise<AcademySnapshot> {
  const existingInflight = inflightMap.get(academyId);
  if (existingInflight) return existingInflight;

  const promise = (async () => {
    const supabase = createAdminSupabaseClient();
    await ensureWeeklyChargesForAcademy(supabase, academyId);

    const [
      playersRes,
      guardiansRes,
      enrollmentsRes,
      schedulesRes,
      sessionsRes,
      chargesRes,
      paymentsRes,
      expensesRes,
      evalsRes,
      routinesRes,
    ] = await Promise.all([
      supabase
        .from('players')
        .select('*')
        .eq('academy_id', academyId)
        .eq('active', true)
        .order('full_name', { ascending: true }),
      supabase
        .from('guardians')
        .select('*')
        .eq('academy_id', academyId)
        .order('full_name', { ascending: true }),
      supabase
        .from('enrollments')
        .select('*')
        .eq('academy_id', academyId)
        .eq('status', 'active'),
      supabase
        .from('training_schedules')
        .select('id, title, modality, day_of_week, start_time, end_time, location, schedule_players(player_id)')
        .eq('academy_id', academyId)
        .eq('active', true)
        .order('day_of_week', { ascending: true })
        .order('start_time', { ascending: true }),
      supabase
        .from('sessions')
        .select('*, attendance(player_id, status, note)')
        .eq('academy_id', academyId)
        .order('session_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('payment_charges')
        .select('*')
        .eq('academy_id', academyId)
        .order('due_date', { ascending: true })
        .limit(150),
      supabase
        .from('payments')
        .select('*')
        .eq('academy_id', academyId)
        .order('paid_at', { ascending: false })
        .limit(150),
      supabase
        .from('expenses')
        .select('*')
        .eq('academy_id', academyId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(150),
      supabase
        .from('evaluations')
        .select('*')
        .eq('academy_id', academyId)
        .order('evaluated_at', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(150),
      supabase
        .from('routines')
        .select('*')
        .eq('academy_id', academyId)
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    const guardianIds = (guardiansRes.data || []).map((g) => g.id);
    let guardianLinks: { guardian_id: string; player_id: string }[] = [];
    if (guardianIds.length > 0) {
      const { data: linksData } = await supabase
        .from('guardian_players')
        .select('guardian_id, player_id')
        .in('guardian_id', guardianIds);
      guardianLinks = linksData || [];
    }

    const schedules: SnapshotSchedule[] = (schedulesRes.data || []).map((s) => ({
      id: s.id,
      title: s.title,
      modality: s.modality as 'group' | 'private',
      day_of_week: s.day_of_week,
      start_time: s.start_time,
      end_time: s.end_time,
      location: s.location,
      playerIds: ((s.schedule_players as unknown as { player_id: string }[]) || []).map(
        (x) => x.player_id
      ),
    }));

    const recentSessions: SnapshotSession[] = (sessionsRes.data || []).map((sess) => ({
      id: sess.id,
      schedule_id: sess.schedule_id,
      session_date: sess.session_date,
      title: sess.title,
      modality: sess.modality as 'group' | 'private',
      notes: sess.notes,
      routine_tag: sess.routine_tag,
      routine_id: (sess as { routine_id?: string | null }).routine_id ?? null,
      focus_tags: Array.isArray((sess as { focus_tags?: string[] }).focus_tags)
        ? (sess as { focus_tags?: string[] }).focus_tags
        : [],
      attendance:
        (sess.attendance as unknown as {
          player_id: string;
          status: AttendanceStatus;
          note: string | null;
        }[]) || [],
    }));

    const snapshot: AcademySnapshot = {
      players: (playersRes.data as Player[]) || [],
      guardians: (guardiansRes.data as Guardian[]) || [],
      guardianLinks,
      enrollments: (enrollmentsRes.data as Enrollment[]) || [],
      schedules,
      recentSessions,
      charges: (chargesRes.data as PaymentCharge[]) || [],
      payments: (paymentsRes.data as PaymentRecord[]) || [],
      expenses: (expensesRes.error ? [] : (expensesRes.data as ExpenseRecord[])) || [],
      evaluations: (evalsRes.data as EvaluationRecord[]) || [],
      routines: (routinesRes.error ? [] : (routinesRes.data as RoutineRecord[])) || [],
    };

    const now = Date.now();
    snapshotCache.set(academyId, {
      data: snapshot,
      freshUntil: now + SNAPSHOT_FRESH_MS,
      staleUntil: now + SNAPSHOT_STALE_MAX_MS,
    });

    return snapshot;
  })();

  inflightMap.set(academyId, promise);
  promise.finally(() => inflightMap.delete(academyId));
  return promise;
}

export async function getAcademySnapshot(academyId: string): Promise<AcademySnapshot> {
  const now = Date.now();
  const cached = snapshotCache.get(academyId);

  if (cached && cached.freshUntil > now) {
    return cached.data;
  }

  // Patrón Stale-While-Revalidate: responde en 0 ms y actualiza en segundo plano sin frenar la UI
  if (cached && cached.staleUntil > now) {
    void fetchAndStoreSnapshot(academyId).catch(() => {});
    return cached.data;
  }

  return fetchAndStoreSnapshot(academyId);
}

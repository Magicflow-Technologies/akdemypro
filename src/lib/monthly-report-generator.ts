import type { createAdminSupabaseClient } from '@/lib/supabase/server';
import { calculateAge, getTodayLimaISO } from '@/lib/dates';

type AdminSupabase = ReturnType<typeof createAdminSupabaseClient>;
import {
  computePlayerProgressAnalytics,
  formatMonthKeyLabel,
  type PlayerSessionAttendance,
} from '@/lib/player-progress';
import { formatCategoryLabel, formatDominantFootLabel, formatPositionLabel } from '@/lib/format';
import { getSportConfig } from '@/lib/sport-config';
import type {
  Academy,
  EvaluationRecord,
  Player,
  PlayerMonthlyReport,
  ProjectionLevel,
} from '@/types/database';

export async function loadPlayerAttendanceWithTopics(
  supabase: AdminSupabase,
  academyId: string,
  playerId: string
): Promise<PlayerSessionAttendance[]> {
  const [attRes, routinesRes] = await Promise.all([
    supabase
      .from('attendance')
      .select('id, status, note, sessions(*)')
      .eq('player_id', playerId)
      .eq('academy_id', academyId)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('routines').select('id, title').eq('academy_id', academyId),
  ]);

  const routineTitleById = new Map<string, string>(
    (routinesRes.error ? [] : routinesRes.data || []).map((r) => [r.id, r.title])
  );

  return (attRes.data || [])
    .map((a) => {
      const rawSess = a.sessions as unknown as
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
      const single = Array.isArray(rawSess) ? rawSess[0] : rawSess;
      return {
        id: a.id,
        status: a.status as 'present' | 'absent' | 'excused',
        note: a.note,
        session_date: single?.session_date || '',
        title: single?.title || 'Entrenamiento',
        routine_tag: single?.routine_tag || null,
        routine_title: single?.routine_id ? routineTitleById.get(single.routine_id) || null : null,
        focus_tags: Array.isArray(single?.focus_tags) ? single.focus_tags : [],
      };
    })
    .sort((a, b) => b.session_date.localeCompare(a.session_date));
}

export async function generateAndSaveMonthlyReport(params: {
  supabase: AdminSupabase;
  academy: Pick<Academy, 'id' | 'name' | 'coach_name' | 'sport'>;
  playerId: string;
  monthKey?: string;
}): Promise<{ report: PlayerMonthlyReport } | { error: string; status: number }> {
  const { supabase, academy, playerId } = params;
  const todayISO = getTodayLimaISO();
  const monthKey =
    params.monthKey && /^\d{4}-\d{2}$/.test(params.monthKey)
      ? params.monthKey
      : todayISO.slice(0, 7);

  const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim();
  if (!apiKey || apiKey.includes('pega_aqui')) {
    return { error: 'Falta configurar DEEPSEEK_API_KEY en el servidor.', status: 400 };
  }

  const [playerRes, evalsRes, attendance] = await Promise.all([
    supabase
      .from('players')
      .select('*')
      .eq('id', playerId)
      .eq('academy_id', academy.id)
      .maybeSingle(),
    supabase
      .from('evaluations')
      .select('*')
      .eq('player_id', playerId)
      .eq('academy_id', academy.id)
      .order('evaluated_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100),
    loadPlayerAttendanceWithTopics(supabase, academy.id, playerId),
  ]);

  const player = playerRes.data as Player | null;
  if (!player) {
    return { error: 'Jugador no encontrado en esta academia.', status: 404 };
  }

  const evaluations = (evalsRes.data || []) as EvaluationRecord[];
  const analytics = computePlayerProgressAnalytics(evaluations, attendance, monthKey);
  const monthSummary =
    analytics.months.find((m) => m.monthKey === monthKey) || analytics.months[0];

  const sportCfg = getSportConfig(academy.sport);
  const age = calculateAge(player.birth_date);
  const ageStage =
    age !== null
      ? age <= 11
        ? `ETAPA FORMATIVA BASE (6-11 años en ${sportCfg.noun}): evalúa coordinación, relación con el balón, constancia y aprendizaje. NUNCA sentencies que no tiene condiciones; sé honesto pero formativo y motivador para la familia.`
        : age <= 17
          ? `ETAPA PRE-COMPETITIVA / PROYECCIÓN (12-17 años en ${sportCfg.noun}): evalúa con criterio real si muestra condiciones competitivas para su edad, perfil de posición (${sportCfg.positions.map((p) => p.value).join(', ')}) según sus stats y talla/peso, fortalezas diferenciales y qué cuello de botella superar para aspirar a pruebas o ligas.`
          : `ETAPA ADULTA (18+ años en ${sportCfg.noun}): enfoque directo en rendimiento físico, técnica y juego.`
      : `Categoría ${formatCategoryLabel(player.category)} en ${sportCfg.noun}: adapta el tono de forma profesional, honesta y constructiva.`;

  const recentNotes = evaluations
    .filter((e) => e.coach_note)
    .slice(0, 4)
    .map((e) => ({ date: e.evaluated_at, note: e.coach_note }));

  const systemPrompt = `Eres el Director Metodológico y Analista Deportivo IA de AKdemypro especializado en ${sportCfg.label} para la academia "${academy.name}" (entrenador: ${academy.coach_name}).
Genera el INFORME MENSUAL Y PROYECCIÓN DEPORTIVA de "${player.full_name}" correspondiente a ${formatMonthKeyLabel(monthKey, true)}.
IMPORTANTE: Habla SIEMPRE en terminología real de ${sportCfg.label} (${sportCfg.pillarHints.technique}; ${sportCfg.pillarHints.physical}; ${sportCfg.pillarHints.tactics}).

REGLA DE EDAD, OBJETIVO GENERAL Y PEDAGOGÍA (CRÍTICA):
${ageStage}
${
  player.general_goal
    ? `- OBJETIVO DECLARADO DEL JUGADOR/FAMILIA: "${player.general_goal}". Alinea SIEMPRE tu evaluación y recomendaciones a este objetivo concreto.`
    : ''
}

DATOS REALES DEL JUGADOR (NO INVENTES CIFRAS):
${JSON.stringify({
  name: player.full_name,
  age,
  category: formatCategoryLabel(player.category),
  position: formatPositionLabel(player.position),
  dominantFoot: formatDominantFootLabel(player.dominant_foot),
  heightCm: player.height_cm ?? null,
  weightKg: player.weight_kg ?? null,
  generalGoal: player.general_goal ?? null,
  monthSummary,
  historicalStartAvg: analytics.historicalStartAvg,
  historicalCurrentAvg: analytics.historicalCurrentAvg,
  historicalDelta: analytics.historicalDelta,
  recentCoachNotes: recentNotes,
  timeline: analytics.timeline.map((t) => ({
    month: t.monthLabel,
    avg: t.avgOverall,
    attPct: t.attendancePct,
  })),
})}

CRITERIOS PARA "projectionLevel":
- "destacada": promedio >= 8.0 (o >= 7.5 con fuerte subida y alta asistencia >= 80%) — muestra condiciones sobresalientes / perfil competitivo para su edad.
- "crecimiento": promedio entre 6.5 y 7.9 o tendencia clara al alza (+0.3 o más) — progresión sólida.
- "desarrollo": promedio entre 5.0 y 6.4 o recién iniciando con pocos datos — construyendo bases.
- "refuerzo": promedio < 5.0, bajada importante (-0.5 o más) o asistencia muy baja (< 60%) — necesita constancia y refuerzo focalizado.

RESPONDE EXCLUSIVAMENTE CON UN JSON VÁLIDO:
{
  "projectionLevel": "destacada" | "crecimiento" | "desarrollo" | "refuerzo",
  "projectionTitle": "Título breve de proyección (ej. Proyección Competitiva Sub-14, En Crecimiento Sólido, Base Formativa en Desarrollo, Requiere Mayor Constancia)",
  "parentSummary": "Resumen claro para los padres (3 a 4 oraciones): cita su asistencia y temas trabajados del mes, explica si subió/se mantuvo/bajó en sus stats y cómo se proyecta según su edad de forma honesta, profesional y motivadora.",
  "strengths": ["2 o 3 fortalezas concretas basadas en sus stats/asistencia reales"],
  "focusAreas": ["2 áreas concretas a trabajar el próximo mes"],
  "coachPrivateNote": "Evaluación técnica PRIVADA solo para el entrenador (2 a 3 oraciones): valoración directa y sincera sobre sus condiciones actuales para su edad, riesgo de estancamiento si existe, y qué tipo de rutina/estímulo priorizar el próximo mes."
}`;

  const baseUrl = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '');
  const model = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

  const dsRes = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Genera el informe mensual y proyección de ${player.full_name} para ${formatMonthKeyLabel(monthKey, true)}.`,
        },
      ],
    }),
  });

  if (!dsRes.ok) {
    const errText = await dsRes.text();
    return {
      error: `Error de DeepSeek (${dsRes.status}): ${errText.slice(0, 180)}`,
      status: 502,
    };
  }

  const dsData = (await dsRes.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const parsed = JSON.parse(dsData.choices?.[0]?.message?.content || '{}') as {
    projectionLevel?: string;
    projectionTitle?: string;
    parentSummary?: string;
    strengths?: string[];
    focusAreas?: string[];
    coachPrivateNote?: string;
  };

  const validLevels: ProjectionLevel[] = ['destacada', 'crecimiento', 'desarrollo', 'refuerzo'];
  const projectionLevel: ProjectionLevel = validLevels.includes(
    parsed.projectionLevel as ProjectionLevel
  )
    ? (parsed.projectionLevel as ProjectionLevel)
    : 'desarrollo';

  const nowIso = new Date().toISOString();
  const upsertRow = {
    academy_id: academy.id,
    player_id: player.id,
    month_key: monthKey,
    projection_level: projectionLevel,
    projection_title: parsed.projectionTitle || 'Seguimiento Mensual',
    parent_summary:
      parsed.parentSummary ||
      'Resumen mensual actualizado con el progreso y asistencia registrados por el entrenador.',
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
    focus_areas: Array.isArray(parsed.focusAreas) ? parsed.focusAreas.slice(0, 4) : [],
    coach_private_note: parsed.coachPrivateNote || null,
    metrics_snapshot: {
      attendancePct: monthSummary?.attendancePct ?? null,
      presentCount: monthSummary?.presentCount ?? 0,
      sessionsTotal: monthSummary?.sessionsTotal ?? 0,
      avgOverall: monthSummary?.avgOverall ?? null,
      deltaOverall: monthSummary?.deltaOverall ?? null,
      workedTopics: monthSummary?.workedTopics ?? [],
    },
    generated_at: nowIso,
    updated_at: nowIso,
  };

  const { data: saved, error: saveErr } = await supabase
    .from('player_monthly_reports')
    .upsert(upsertRow, { onConflict: 'player_id,month_key' })
    .select('*')
    .single();

  if (saveErr || !saved) {
    return {
      error:
        saveErr?.code === '42P01'
          ? 'Falta ejecutar la migración 009_player_progress_and_monthly_reports.sql en Supabase Studio.'
          : saveErr?.message || 'Error guardando informe mensual.',
      status: 500,
    };
  }

  return { report: saved as PlayerMonthlyReport };
}

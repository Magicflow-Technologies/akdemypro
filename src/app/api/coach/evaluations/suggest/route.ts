import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { calculateAge, getTodayLimaISO } from '@/lib/dates';
import {
  clampHalfScore,
  computePlayerProgressAnalytics,
  roundOne,
} from '@/lib/player-progress';
import { loadPlayerAttendanceWithTopics } from '@/lib/monthly-report-generator';
import { getSportConfig } from '@/lib/sport-config';
import type { EvaluationRecord, Player } from '@/types/database';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json(
        { error: 'No tienes permiso para evaluar jugadores.' },
        { status: 403 }
      );
    }

    const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim();
    if (!apiKey || apiKey.includes('pega_aqui')) {
      return NextResponse.json(
        { error: 'Falta configurar DEEPSEEK_API_KEY en el servidor.' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      playerId?: string;
      observation?: string;
    };
    const playerId = String(body.playerId || '').trim();
    const observation = String(body.observation || '').trim();

    if (!playerId || !observation) {
      return NextResponse.json(
        { error: 'Describe brevemente cómo viste al jugador para sugerir sus stats.' },
        { status: 400 }
      );
    }

    const [playerRes, evalsRes, attendance] = await Promise.all([
      ctx.supabase
        .from('players')
        .select('*')
        .eq('id', playerId)
        .eq('academy_id', ctx.academy.id)
        .maybeSingle(),
      ctx.supabase
        .from('evaluations')
        .select('*')
        .eq('player_id', playerId)
        .eq('academy_id', ctx.academy.id)
        .order('evaluated_at', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(10),
      loadPlayerAttendanceWithTopics(ctx.supabase, ctx.academy.id, playerId),
    ]);

    const player = playerRes.data as Player | null;
    if (!player) {
      return NextResponse.json({ error: 'Jugador no encontrado' }, { status: 404 });
    }

    const evaluations = (evalsRes.data || []) as EvaluationRecord[];
    const lastEval = evaluations[0] || null;
    const todayISO = getTodayLimaISO();
    const analytics = computePlayerProgressAnalytics(
      evaluations,
      attendance,
      todayISO.slice(0, 7)
    );
    const currentMonth = analytics.months[0];

    const baseline = lastEval
      ? {
          evaluatedAt: lastEval.evaluated_at,
          technique: Number(lastEval.technique),
          physical: Number(lastEval.physical),
          tactics: Number(lastEval.tactics),
          attitude: Number(lastEval.attitude),
        }
      : {
          evaluatedAt: null,
          technique: 5.5,
          physical: 5.5,
          tactics: 5.5,
          attitude: 7.0,
        };

    const sportCfg = getSportConfig(ctx.academy.sport);
    const systemPrompt = `Eres un preparador metodológico de ${sportCfg.noun} formativo que ayuda a un entrenador a traducir sus observaciones en puntajes objetivos en escala 1.0 a 10.0 (en pasos de 0.5: ej. 6.0, 6.5, 7.0).
Pilares evaluados en ${sportCfg.label}: Técnica (${sportCfg.pillarHints.technique}), Físico (${sportCfg.pillarHints.physical}), Táctica (${sportCfg.pillarHints.tactics}), Actitud (${sportCfg.pillarHints.attitude}).

REGLAS ANTI-INFLACIÓN OBLIGATORIAS (MUY IMPORTANTES):
- Toma SIEMPRE el puntaje anterior (baseline) como referencia si ya existe evaluación previa.
- En un periodo normal (1 a 4 semanas), los cambios realistas son graduales:
  * Retroceso / falta de ritmo / muchas inasistencias: -0.5 a -1.0
  * Igual / consolidando sin cambio fuerte: 0
  * Mejora leve o constante: +0.5
  * Mejora notable y clara: +1.0 (NUNCA subas más de +1.5 en un solo ciclo salvo primera evaluación inicial).
- Si la asistencia del mes es alta (>= 85%) y el profe reporta buena disciplina, puedes reflejarlo en Actitud (+0.5 si no está ya en 9.5+). Si faltó mucho (< 60%), evita subir Físico/Actitud.
- Si el profe NO menciona un pilar específico, mantenlo igual al baseline (0 de cambio).
- Si es la PRIMERA evaluación (evaluatedAt: null), calibra honestamente entre 4.5 y 8.0 según lo descrito y su edad (${calculateAge(player.birth_date) ?? 'no especificada'} años).

DATOS REALES DEL JUGADOR:
${JSON.stringify({
  name: player.full_name,
  age: calculateAge(player.birth_date),
  position: player.position,
  baseline,
  currentMonthAttendancePct: currentMonth?.attendancePct ?? null,
  currentMonthPresent: currentMonth?.presentCount ?? 0,
  currentMonthTotal: currentMonth?.sessionsTotal ?? 0,
  workedTopicsThisMonth: currentMonth?.workedTopics ?? [],
})}

RESPONDE EXCLUSIVAMENTE CON JSON VÁLIDO:
{
  "technique": 6.5,
  "physical": 6.0,
  "tactics": 5.5,
  "attitude": 8.0,
  "reasoning": "Explicación corta (2 líneas) de por qué se propuso cada subida/bajada.",
  "suggestedCoachNote": "Nota profesional lista para mostrar al padre (máx 180 caracteres)."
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
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Observación del entrenador: "${observation}"` },
        ],
      }),
    });

    if (!dsRes.ok) {
      const errText = await dsRes.text();
      return NextResponse.json(
        { error: `Error de DeepSeek (${dsRes.status}): ${errText.slice(0, 180)}` },
        { status: 502 }
      );
    }

    const dsData = (await dsRes.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const parsed = JSON.parse(dsData.choices?.[0]?.message?.content || '{}') as {
      technique?: number;
      physical?: number;
      tactics?: number;
      attitude?: number;
      reasoning?: string;
      suggestedCoachNote?: string;
    };

    const technique = clampHalfScore(parsed.technique, baseline.technique);
    const physical = clampHalfScore(parsed.physical, baseline.physical);
    const tactics = clampHalfScore(parsed.tactics, baseline.tactics);
    const attitude = clampHalfScore(parsed.attitude, baseline.attitude);

    return NextResponse.json({
      ok: true,
      suggestion: {
        technique,
        physical,
        tactics,
        attitude,
        deltas: {
          technique: roundOne(technique - baseline.technique),
          physical: roundOne(physical - baseline.physical),
          tactics: roundOne(tactics - baseline.tactics),
          attitude: roundOne(attitude - baseline.attitude),
        },
        reasoning: parsed.reasoning || 'Puntajes calibrados según su evolución y asistencia.',
        suggestedCoachNote: String(parsed.suggestedCoachNote || '').slice(0, 220),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error calculando sugerencia IA' },
      { status: 500 }
    );
  }
}

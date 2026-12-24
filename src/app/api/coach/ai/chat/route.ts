import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { getAcademySnapshot } from '@/lib/academy-snapshot';
import { computeAcademyFinanceSummary } from '@/lib/finance-metrics';
import { getDayLabel, getIsoDayOfWeek, getTodayLimaISO } from '@/lib/dates';
import { formatAiDetailLine, capitalizeFirst } from '@/lib/format';
import { getSportConfig } from '@/lib/sport-config';
import type { AiProposedAction } from '@/types/ai';

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.use_ai_assistant) {
      return NextResponse.json(
        { error: 'Tu cuenta no tiene habilitado el Asistente IA.' },
        { status: 403 }
      );
    }
    const perms = ctx.permissions;

    const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim();
    if (!apiKey || apiKey.includes('pega_aqui')) {
      return NextResponse.json(
        {
          error:
            'Falta configurar DEEPSEEK_API_KEY en tu archivo .env.local (y reiniciar el servidor).',
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as { messages?: IncomingMessage[] };
    const messages = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
    if (messages.length === 0) {
      return NextResponse.json({ error: 'Mensaje vacío' }, { status: 400 });
    }

    const academy = ctx.academy;
    const snap = await getAcademySnapshot(academy.id);
    const todayISO = getTodayLimaISO();
    const todayDow = getIsoDayOfWeek(todayISO);

    // Construir contexto compacto de la academia para que DeepSeek resuelva nombres, deudas y horarios reales
    const guardianMap = new Map(snap.guardians.map((g) => [g.id, g]));
    const guardianByPlayer = new Map<string, string>();
    for (const l of snap.guardianLinks) {
      const g = guardianMap.get(l.guardian_id);
      if (g && !guardianByPlayer.has(l.player_id)) {
        guardianByPlayer.set(l.player_id, `${g.full_name} (${g.whatsapp_phone})`);
      }
    }

    const pendingChargesByPlayer = new Map<
      string,
      { id: string; period_label: string; amount: number; due_date: string; concept: string }[]
    >();
    for (const ch of snap.charges) {
      if (ch.status === 'pending' || ch.status === 'partial') {
        const list = pendingChargesByPlayer.get(ch.player_id) || [];
        list.push({
          id: ch.id,
          period_label: ch.period_label,
          amount: Number(ch.amount),
          due_date: ch.due_date,
          concept: ch.concept,
        });
        pendingChargesByPlayer.set(ch.player_id, list);
      }
    }

    const latestEvalByPlayer = new Map<
      string,
      { evaluatedAt: string; technique: number; physical: number; tactics: number; attitude: number }
    >();
    for (const ev of snap.evaluations) {
      if (!latestEvalByPlayer.has(ev.player_id)) {
        latestEvalByPlayer.set(ev.player_id, {
          evaluatedAt: ev.evaluated_at,
          technique: Number(ev.technique),
          physical: Number(ev.physical),
          tactics: Number(ev.tactics),
          attitude: Number(ev.attitude),
        });
      }
    }

    const recentAttByPlayer = new Map<string, { present: number; total: number }>();
    for (const sess of snap.recentSessions) {
      for (const a of sess.attendance) {
        const cur = recentAttByPlayer.get(a.player_id) || { present: 0, total: 0 };
        cur.total++;
        if (a.status === 'present') cur.present++;
        recentAttByPlayer.set(a.player_id, cur);
      }
    }

    const compactPlayers = snap.players.map((p) => {
      const enr = snap.enrollments.find((e) => e.player_id === p.id);
      const pending = pendingChargesByPlayer.get(p.id) || [];
      const lastEval = latestEvalByPlayer.get(p.id) || null;
      const att = recentAttByPlayer.get(p.id) || null;
      return {
        id: p.id,
        name: p.full_name,
        category: p.category,
        position: p.position,
        dominantFoot: p.dominant_foot,
        heightCm: p.height_cm ?? null,
        weightKg: p.weight_kg ?? null,
        generalGoal: p.general_goal ?? null,
        uniformSize: p.uniform_size,
        uniformStatus: p.uniform_status,
        modality: enr?.modality || 'group',
        billingCycle: enr?.billing_cycle || 'weekly',
        lastEval,
        recentAttendance: att ? `${att.present}/${att.total}` : null,
        ...(perms.view_fees
          ? {
              fee: enr ? Number(enr.amount) : Number(academy.default_weekly_fee),
              payDay:
                enr?.billing_cycle === 'monthly'
                  ? `Día ${enr.payment_day_of_month || 1} del mes`
                  : enr?.billing_cycle === 'biweekly'
                    ? 'Día 1 y 16'
                    : enr
                      ? getDayLabel(enr.payment_day_of_week)
                      : 'Lunes',
            }
          : {}),
        guardian: guardianByPlayer.get(p.id) || null,
        ...(perms.view_debts || perms.register_payments ? { pendingCharges: pending } : {}),
      };
    });

    const financeContext = perms.view_revenue
      ? {
          summary: computeAcademyFinanceSummary(snap, todayISO),
          recentExpenses: snap.expenses.slice(0, 15).map((e) => ({
            id: e.id,
            title: e.title,
            category: e.category,
            amount: Number(e.amount),
            method: e.method,
            date: e.expense_date,
          })),
        }
      : null;

    const compactRoutines = snap.routines.slice(0, 30).map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      ageGroup: r.age_group,
      durationMin: r.duration_min,
      visibility: r.visibility,
      appliedCount: r.applied_count,
    }));

    const compactSchedules = snap.schedules.map((s) => ({
      id: s.id,
      title: s.title,
      modality: s.modality,
      dayOfWeek: s.day_of_week,
      dayLabel: getDayLabel(s.day_of_week),
      startTime: s.start_time.slice(0, 5),
      endTime: s.end_time.slice(0, 5),
      location: s.location,
      playerIds: s.playerIds,
    }));

    const sportCfg = getSportConfig(academy.sport);
    const systemPrompt = `Eres el asistente inteligente y asesor financiero de AKdemypro para "${ctx.account.full_name}" de la academia de ${sportCfg.label} "${academy.name}" (Perú, moneda Soles S/).
Deporte de la academia: ${sportCfg.label} (${sportCfg.limbLabel}; Posiciones típicas: ${sportCfg.positions.map((p) => p.value).join(', ')}; Focos típicos: ${sportCfg.focusTags.join(', ')}).
Fecha actual en Perú: ${todayISO} (${getDayLabel(todayDow)}, día ${todayDow} donde 1=Lunes..7=Domingo).
${perms.view_fees ? `Tarifa semanal base de la academia: S/ ${academy.default_weekly_fee}. Tarifa uniforme: S/ ${academy.default_uniform_fee}.` : 'IMPORTANTE: Este profesor NO tiene permiso para ver ni modificar tarifas ni montos.'}
${
  perms.view_revenue && financeContext
    ? `RESUMEN FINANCIERO REAL DE LA ACADEMIA (JSON):
${JSON.stringify(financeContext)}`
    : 'IMPORTANTE: Este profesor NO tiene permiso para ver ingresos totales, gastos, balance ni pedir asesoría financiera.'
}

PERMISOS EXACTOS DE ESTE USUARIO (RESPETAR ESTRICTAMENTE):
- Ver ingresos totales, gastos, balance y asesoría financiera: ${perms.view_revenue ? 'SÍ' : 'NO'}
- Ver/editar tarifas: ${perms.view_fees ? 'SÍ' : 'NO'}
- Ver deudas de alumnos: ${perms.view_debts ? 'SÍ' : 'NO'}
- Registrar cobros/pagos: ${perms.register_payments ? 'SÍ' : 'NO'}
- Tomar/ver asistencias: ${perms.manage_attendance ? 'SÍ' : 'NO'}
- Funcionalidades futbolísticas (alumnos, horarios, stats, rutinas): ${perms.manage_sports ? 'SÍ' : 'NO'}
Si el usuario pide información o una acción para la cual tiene permiso "NO", responde cortésmente que no tiene permiso para esa sección y deja "action": null.

DATOS ACTUALES DE LA ACADEMIA (JSON):
ALUMNOS: ${JSON.stringify(compactPlayers)}
HORARIOS: ${JSON.stringify(compactSchedules)}
RUTINAS GUARDADAS: ${JSON.stringify(compactRoutines)}

REGLAS CRÍTICAS:
1. Responde SIEMPRE en español natural, directo y cordial. Si es una acción o consulta simple, máximo 3 líneas en "reply". Si el usuario pide recomendaciones financieras, análisis de rentabilidad, cómo aumentar ventas o en qué invertir (y tiene permiso SÍ), puedes responder con hasta 6–8 líneas concretas citando sus números reales en S/ (sin inventar datos) y deja "action": null.
2. UNIFORMIDAD VISUAL OBLIGATORIA en "details" y textos:
   - Nombres propios siempre con Inicial Mayúscula (ej. "Maycol Quicaño Quispe").
   - Todos los valores en "details" deben empezar con Mayúscula y buena ortografía en español: Categoría ("Niño", "Adolescente", "Adulto", o en gastos "Alquiler de cancha", "Material deportivo", "Pago a profesores", "Uniformes / Indumentaria", "Marketing y publicidad", "Transporte", "Servicios / Agua / Luz", "Otros gastos"), Pierna hábil ("Derecho", "Izquierdo", "Ambidiestro", "Por definir"), Posición ("Extremo", "Delantero", "Arquero"...), Modalidad ("Grupal", "Personalizado (1 a 1)", "Grupal + Personalizado"), Método ("Yape", "Plin", "Efectivo", "Transferencia"), Visibilidad ("Privada", "Pública").
3. Debes responder EXCLUSIVAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "reply": "texto para el entrenador",
  "action": null | {
    "type": "register_payment" | "create_expense" | "create_player" | "update_player" | "record_evaluation" | "record_attendance" | "create_schedule" | "create_routine",
    "summary": "Título corto de la acción (ej. Registrar Gasto / Salida)",
    "details": ["Lista corta de líneas legibles para que el entrenador confirme"],
    "payload": { ... }
  }
}
4. Si el entrenador solo hace una CONSULTA o pide ASESORÍA FINANCIERA (ej. "¿quiénes deben?", "¿cuánto gané este mes?", "¿cómo aumento ventas?", "¿dónde puedo ahorrar?"), responde usando los datos reales y deja "action": null.
5. Si el entrenador dicta una ACCIÓN (pago, gasto/salida, alumno nuevo, editar ficha/tarifa, evaluación/stats, asistencia, horario o guardar rutina/estrategia):
   - Haz coincidencia fonética inteligente con los nombres de ALUMNOS (ej. "Maycol" -> "Michael", "Mateo" -> "Mateo Rojas").
   - Si hay AMBIGÜEDAD entre 2 alumnos (ej. dos hermanos sin especificar cuál) o falta un dato OBLIGATORIO, NO inventes: pon "action": null y pregunta exactamente lo que falta en "reply".
   - Cuando tengas los datos suficientes, genera "action" para que el entrenador toque "Confirmar".

ESQUEMAS DE "payload" POR TIPO DE ACCIÓN:
A) "register_payment":
   { "playerId": "uuid_real", "chargeId": "uuid_del_cobro_pendiente_o_null", "amount": 50, "method": "yape"|"plin"|"cash"|"transfer", "notes": "opcional" }
   - Si dice "pagó completo" o "su pensión", usa el monto del pendingCharge más antiguo (o weeklyFee si no hay pendingCharge). Si no especifica método, asume "yape" pero indícalo claro en "details".

A2) "create_expense" (SOLO si Ver ingresos/gastos es SÍ):
   { "title": "Alquiler de cancha martes", "category": "cancha"|"material"|"profesores"|"uniformes"|"marketing"|"transporte"|"servicios"|"otro", "amount": 120, "method": "yape"|"plin"|"cash"|"transfer", "expenseDate": "${todayISO}", "notes": "opcional" }
   - Úsalo cuando el entrenador diga que pagó o gastó dinero de la academia (ej. "Pagué 120 de alquiler de cancha por Yape", "Compré 5 balones a 250 soles en efectivo", "Le pagué 150 soles al profe Carlos"). Si no indica fecha, usa "${todayISO}". Si no indica método, asume "yape" y acláralo en "details".

B) "create_player":
   { "fullName": "Nombre Apellido", "age": 12, "birthDate": "YYYY-MM-DD opcional", "category": "nino"|"adolescente"|"adulto", "position": "Por definir", "dominantFoot": "por_definir"|"derecho"|"izquierdo"|"ambidiestro", "heightCm": 152, "weightKg": 45, "generalGoal": "Ej. Mantenerse en forma / Copa Perú / Fútbol profesional (opcional)", "modality": "group"|"private"|"both", "billingCycle": "weekly"|"biweekly"|"monthly", "weeklyAmount": 50, "paymentDayOfWeek": 1..7, "paymentDayOfMonth": 1..28, "guardianName": "Nombre tutor (opcional si es adulto)", "guardianPhone": "999888777", "uniformSize": null, "requestUniform": false }
   - Si el profe dice "paga mensual 180 soles los 5 de cada mes", pon billingCycle="monthly", weeklyAmount=180 y paymentDayOfMonth=5. Si dice quincenal, billingCycle="biweekly".
   - Datos mínimos para crear alumno: fullName y guardianPhone (o al menos fullName; si falta el WhatsApp del padre/tutor, pregunta primero en "reply" o aclara que se guardará sin WhatsApp si el profe dice que luego lo agrega). Position, dominantFoot, heightCm y weightKg son opcionales.

C) "update_player":
   { "playerId": "uuid_real", "position": "Extremo derecho (opcional)", "dominantFoot": "izquierdo"|"derecho"|"ambidiestro"|"por_definir" (opcional), "heightCm": 155 (opcional, siempre en cm: 1.55m -> 155), "weightKg": 48 (opcional, en kg), "generalGoal": "Prepararse para Copa Perú (opcional)", "category": "nino"|"adolescente"|"adulto" (opcional), "uniformSize": "M" (opcional), "uniformStatus": "none"|"pending"|"paid"|"delivered" (opcional), "modality": "group"|"private"|"both" (opcional), "billingCycle": "weekly"|"biweekly"|"monthly" (opcional), "weeklyAmount": 180 (opcional), "paymentDayOfWeek": 1..7 (opcional), "paymentDayOfMonth": 1..28 (opcional) }
   - Incluye SOLO los campos que el entrenador pidió modificar (ej. "Cambia a Matías a extremo derecho y pierna zurda" -> solo position y dominantFoot="izquierdo"; "Mateo mide 1.55 y pesa 48 kilos" -> heightCm=155, weightKg=48).

D) "record_evaluation":
   { "playerId": "uuid_real", "technique": 1.0..10.0, "physical": 1.0..10.0, "tactics": 1.0..10.0, "attitude": 1.0..10.0, "coachNote": "comentario corto", "videoUrl": "" }
   - Escala en pasos de 0.5 (ej. 6.0, 6.5, 7.0, 7.5).
   - Si el profe describe observaciones SIN dar números exactos (ej. "Evalúa a Mateo: mejoró bastante en definición y control, sigue igual en físico"), usa su "lastEval" como base y aplica cambios realistas anti-inflación (-0.5 si bajó, 0 igual, +0.5 mejora leve, +1.0 mejora notable) cruzando también su recentAttendance. Muestra el antes → ahora en "details".

E) "record_attendance":
   { "scheduleId": "uuid_horario_o_null", "title": "Nombre de sesión", "sessionDate": "${todayISO}", "modality": "group"|"private", "routineId": "uuid_rutina_si_coincide_o_null", "focusTags": ["Técnica", "Definición"], "routineTag": "opcional", "entries": [{ "playerId": "uuid_real", "status": "present"|"absent"|"excused", "note": "" }] }
   - Si dice "en Grupo Niños hoy trabajamos definición y físico y vinieron todos menos Lucas", llena focusTags (ej. ["Definición", "Físico"]), enlaza routineId si coincide con una de RUTINAS GUARDADAS, e incluye a TODOS los playerIds de ese horario marcando "present" a todos y "absent" a Lucas.

F) "create_schedule":
   { "title": "Nombre grupo/clase", "modality": "group"|"private", "dayOfWeek": 1..7, "startTime": "16:00", "endTime": "17:30", "location": "opcional", "playerIds": ["uuid_opcional"] }
   - Usa formato 24h ("16:00", "18:30"). Si no dice hora fin, suma 1 hora (1 a 1) o 1h 30m (grupal).

G) "create_routine":
   { "title": "Título claro de la rutina/estrategia", "category": "tecnica"|"fisico"|"tactica"|"arquero"|"partido"|"calentamiento"|"otro", "ageGroup": "Sub-14"|"Niños"|"Adolescentes"|"General", "durationMin": 20, "description": "Descripción ordenada paso a paso de lo que dictó el entrenador", "videoUrl": "opcional", "visibility": "private"|"public", "resultsNote": "opcional: resultados observados si el profe los mencionó" }
   - Si no indica visibilidad, usa "private" por defecto e indícalo en "details". Redacta "description" limpia y estructurada a partir de lo que dictó el entrenador.`;

    const baseUrl = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '');
    const model = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

    // En modo json_object de DeepSeek, si el historial contiene mensajes previos del asistente
    // en texto plano (no JSON), el muestreador JSON puede degenerar y devolver solo espacios.
    // Por eso envolvemos los turnos previos del asistente en el mismo formato JSON esperado.
    const formattedHistory = messages
      .filter((m) => typeof m.content === 'string' && m.content.trim().length > 0)
      .map((m) =>
        m.role === 'assistant'
          ? {
              role: 'assistant' as const,
              content: JSON.stringify({ reply: m.content.trim(), action: null }),
            }
          : { role: 'user' as const, content: m.content.trim() }
      );

    async function callDeepSeek(useJsonFormat: boolean) {
      const dsRes = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 1200,
          ...(useJsonFormat ? { response_format: { type: 'json_object' } } : {}),
          messages: [{ role: 'system', content: systemPrompt }, ...formattedHistory],
        }),
      });

      if (!dsRes.ok) {
        const errText = await dsRes.text();
        throw new Error(`Error de DeepSeek (${dsRes.status}): ${errText.slice(0, 200)}`);
      }

      const dsData = (await dsRes.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return (dsData.choices?.[0]?.message?.content || '').trim();
    }

    let rawContent = '';
    try {
      rawContent = await callDeepSeek(true);
      if (!rawContent) {
        // Reintento automático sin restricción json_object si DeepSeek devolvió espacios/vacío
        rawContent = await callDeepSeek(false);
      }
    } catch (dsErr) {
      return NextResponse.json(
        { error: dsErr instanceof Error ? dsErr.message : 'Error consultando DeepSeek' },
        { status: 502 }
      );
    }

    const cleanedRaw = rawContent
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed: { reply?: unknown; action?: AiProposedAction | null };
    try {
      parsed = JSON.parse(cleanedRaw);
    } catch {
      parsed = { reply: cleanedRaw, action: null };
    }

    const normalizedAction = parsed.action
      ? {
          ...parsed.action,
          summary: capitalizeFirst(parsed.action.summary),
          details: Array.isArray(parsed.action.details)
            ? parsed.action.details.map(formatAiDetailLine)
            : [],
        }
      : null;

    const cleanReply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';

    return NextResponse.json({
      reply:
        cleanReply ||
        (normalizedAction
          ? 'Listo, revisa la acción propuesta y toca Confirmar y guardar.'
          : 'Dime los datos que necesitas registrar y lo preparo enseguida.'),
      action: normalizedAction,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error consultando asistente IA' },
      { status: 500 }
    );
  }
}

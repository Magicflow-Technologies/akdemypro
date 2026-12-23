import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { getAcademySnapshot } from '@/lib/academy-snapshot';
import { computeAcademyFinanceSummary } from '@/lib/finance-metrics';
import { getTodayLimaISO } from '@/lib/dates';
import { getSportConfig } from '@/lib/sport-config';

export interface FinanceAdviceRecommendation {
  category: 'aumentar_ventas' | 'reducir_costos' | 'inversion' | 'cobranza';
  title: string;
  action: string;
  estimatedImpact: string;
}

export interface FinanceAdviceResponse {
  healthStatus: 'excelente' | 'saludable' | 'alerta' | 'critico';
  executiveSummary: string;
  kpisHighlight: string[];
  recommendations: FinanceAdviceRecommendation[];
}

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.view_revenue && !ctx.permissions.full_control) {
      return NextResponse.json(
        { error: 'No tienes permiso para consultar el Asesor Financiero IA.' },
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

    let question = '';
    try {
      const body = (await request.json()) as { question?: string };
      question = String(body.question || '').trim().slice(0, 400);
    } catch {
      question = '';
    }

    const academy = ctx.academy;
    const snap = await getAcademySnapshot(academy.id);
    const todayISO = getTodayLimaISO();
    const metrics = computeAcademyFinanceSummary(snap, todayISO);

    const recentExpensesSample = snap.expenses.slice(0, 15).map((e) => ({
      title: e.title,
      category: e.category,
      amount: Number(e.amount),
      date: e.expense_date,
    }));

    const sportCfg = getSportConfig(academy.sport);
    const systemPrompt = `Eres el Asesor Financiero y de Crecimiento de AKdemypro para la academia de ${sportCfg.noun} "${academy.name}" en Perú (moneda Soles S/).
Tu objetivo es analizar los números reales de la academia y entregar recomendaciones prácticas, específicas y accionables para:
1) Aumentar ventas / ingresos (nuevos alumnos, upsell a clases personalizadas 1 a 1, packs hermanos, uniformes, referidos).
2) Mejorar rentabilidad y controlar gastos (alquiler de cancha, material, pago a profes, etc.).
3) Recuperar cobranza vencida rápidamente por WhatsApp/Yape.
4) Sugerir dónde conviene reinvertir la utilidad neta (ej. pauta local TikTok/Meta Ads, equipamiento, nuevo horario rentable).

DATOS REALES DE LA ACADEMIA AL ${todayISO} (JSON):
${JSON.stringify({
  academyName: academy.name,
  defaultWeeklyFee: Number(academy.default_weekly_fee),
  defaultUniformFee: Number(academy.default_uniform_fee),
  schedulesCount: snap.schedules.length,
  metrics,
  recentExpensesSample,
})}

INSTRUCCIONES CRÍTICAS:
- Habla en español claro, profesional y directo para un dueño de academia en Perú (usa "S/" para montos).
- Cita SIEMPRE sus cifras reales (no inventes números que no estén en el JSON; si aún no tiene gastos registrados, recomiéndale qué gastos fijos debería empezar a registrar como cancha/material/profes para medir su margen real).
- Responde EXCLUSIVAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "healthStatus": "excelente" | "saludable" | "alerta" | "critico",
  "executiveSummary": "Diagnóstico conciso de 2 a 3 oraciones sobre su caja, margen y potencial actual.",
  "kpisHighlight": [
    "Dato clave 1 con número real",
    "Dato clave 2 con número real",
    "Dato clave 3 con número real"
  ],
  "recommendations": [
    {
      "category": "aumentar_ventas" | "reducir_costos" | "inversion" | "cobranza",
      "title": "Título corto y accionable (máx 8 palabras)",
      "action": "Paso concreto que el entrenador puede hacer esta misma semana (2-3 líneas).",
      "estimatedImpact": "Ej. +S/ 300 a S/ 500/mes o Ahorro del 15%"
    }
  ]
}
- Incluye exactamente 3 o 4 recomendaciones priorizadas por impacto inmediato.`;

    const userMessage = question
      ? `Analiza mis finanzas actuales y responde especialmente esta consulta: "${question}"`
      : 'Analiza los ingresos, gastos, deudas y métricas actuales de mi academia y dame un plan concreto para ganar más, optimizar gastos y decidir en qué invertir.';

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
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
    });

    if (!dsRes.ok) {
      const errText = await dsRes.text();
      return NextResponse.json(
        { error: `Error de DeepSeek (${dsRes.status}): ${errText.slice(0, 200)}` },
        { status: 502 }
      );
    }

    const dsData = (await dsRes.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const rawContent = dsData.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(rawContent) as Partial<FinanceAdviceResponse>;

    const advice: FinanceAdviceResponse = {
      healthStatus: ['excelente', 'saludable', 'alerta', 'critico'].includes(
        parsed.healthStatus || ''
      )
        ? (parsed.healthStatus as FinanceAdviceResponse['healthStatus'])
        : 'saludable',
      executiveSummary:
        parsed.executiveSummary ||
        'Aquí tienes un análisis basado en tus ingresos, gastos y cartera de alumnos actuales.',
      kpisHighlight: Array.isArray(parsed.kpisHighlight) ? parsed.kpisHighlight.slice(0, 4) : [],
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.slice(0, 4)
        : [],
    };

    return NextResponse.json({ ok: true, advice, metrics });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error generando análisis financiero IA' },
      { status: 500 }
    );
  }
}

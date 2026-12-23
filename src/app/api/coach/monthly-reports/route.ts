import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { getTodayLimaISO } from '@/lib/dates';
import { generateAndSaveMonthlyReport } from '@/lib/monthly-report-generator';
import type { ProjectionLevel } from '@/types/database';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json(
        { error: 'No tienes permiso para generar informes deportivos.' },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      playerId?: string;
      monthKey?: string;
      all?: boolean;
      onlyMissing?: boolean;
    };

    const todayISO = getTodayLimaISO();
    const monthKey =
      body.monthKey && /^\d{4}-\d{2}$/.test(body.monthKey)
        ? body.monthKey
        : todayISO.slice(0, 7);

    // MODO MASIVO: actualizar todos los jugadores activos de la academia
    if (body.all) {
      const { data: activePlayers } = await ctx.supabase
        .from('players')
        .select('id, full_name')
        .eq('academy_id', ctx.academy.id)
        .eq('active', true)
        .order('full_name', { ascending: true });

      const list = activePlayers || [];
      if (list.length === 0) {
        return NextResponse.json({ ok: true, updatedCount: 0, skippedCount: 0, errors: [] });
      }

      let existingSet = new Set<string>();
      if (body.onlyMissing) {
        const { data: existingReports } = await ctx.supabase
          .from('player_monthly_reports')
          .select('player_id')
          .eq('academy_id', ctx.academy.id)
          .eq('month_key', monthKey);
        existingSet = new Set((existingReports || []).map((r) => r.player_id));
      }

      const targets = body.onlyMissing
        ? list.filter((p) => !existingSet.has(p.id))
        : list;

      let updatedCount = 0;
      const errors: string[] = [];

      // Procesar en lotes de 3 en paralelo para ser rápido sin saturar DeepSeek
      for (let i = 0; i < targets.length; i += 3) {
        const batch = targets.slice(i, i + 3);
        const results = await Promise.all(
          batch.map((pl) =>
            generateAndSaveMonthlyReport({
              supabase: ctx.supabase,
              academy: ctx.academy!,
              playerId: pl.id,
              monthKey,
            })
          )
        );
        results.forEach((res, idx) => {
          if ('report' in res) {
            updatedCount++;
          } else {
            errors.push(`${batch[idx].full_name}: ${res.error}`);
          }
        });
      }

      return NextResponse.json({
        ok: true,
        monthKey,
        updatedCount,
        skippedCount: list.length - targets.length,
        errors,
      });
    }

    // MODO INDIVIDUAL: 1 jugador
    const playerId = String(body.playerId || '').trim();
    if (!playerId) {
      return NextResponse.json({ error: 'Falta playerId' }, { status: 400 });
    }

    const result = await generateAndSaveMonthlyReport({
      supabase: ctx.supabase,
      academy: ctx.academy,
      playerId,
      monthKey,
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ ok: true, report: result.report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error generando informe mensual' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json(
        { error: 'No tienes permiso para editar informes deportivos.' },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      id?: string;
      projectionTitle?: string;
      projectionLevel?: ProjectionLevel;
      parentSummary?: string;
      coachPrivateNote?: string;
    };

    if (!body.id) {
      return NextResponse.json({ error: 'Falta id del informe' }, { status: 400 });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof body.projectionTitle === 'string' && body.projectionTitle.trim()) {
      updates.projection_title = body.projectionTitle.trim();
    }
    if (
      body.projectionLevel &&
      ['destacada', 'crecimiento', 'desarrollo', 'refuerzo'].includes(body.projectionLevel)
    ) {
      updates.projection_level = body.projectionLevel;
    }
    if (typeof body.parentSummary === 'string' && body.parentSummary.trim()) {
      updates.parent_summary = body.parentSummary.trim();
    }
    if (typeof body.coachPrivateNote === 'string') {
      updates.coach_private_note = body.coachPrivateNote.trim() || null;
    }

    const { data, error } = await ctx.supabase
      .from('player_monthly_reports')
      .update(updates)
      .eq('id', body.id)
      .eq('academy_id', ctx.academy.id)
      .select('*')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, report: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando informe' },
      { status: 500 }
    );
  }
}

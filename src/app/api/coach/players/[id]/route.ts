import { NextResponse } from 'next/server';
import { getCoachContextForApi, invalidateWeeklyChargesCache } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { formatPersonName, formatPositionLabel, formatUniformSize } from '@/lib/format';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json({ error: 'No tienes permiso para editar jugadores.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const playerUpdates: Record<string, unknown> = {};
    if (body.full_name !== undefined) playerUpdates.full_name = formatPersonName(body.full_name);
    if (body.birth_date !== undefined) playerUpdates.birth_date = body.birth_date || null;
    if (body.category !== undefined) playerUpdates.category = body.category;
    if (body.position !== undefined) playerUpdates.position = formatPositionLabel(body.position);
    if (body.dominant_foot !== undefined) playerUpdates.dominant_foot = body.dominant_foot;
    if (body.height_cm !== undefined) {
      const val = String(body.height_cm ?? '').trim();
      playerUpdates.height_cm = val === '' ? null : Number(val);
    }
    if (body.weight_kg !== undefined) {
      const val = String(body.weight_kg ?? '').trim();
      playerUpdates.weight_kg = val === '' ? null : Number(val);
    }
    if (body.uniform_size !== undefined) playerUpdates.uniform_size = formatUniformSize(body.uniform_size);

    if (Object.keys(playerUpdates).length > 0) {
      let { error: pErr } = await ctx.supabase
        .from('players')
        .update(playerUpdates)
        .eq('id', id)
        .eq('academy_id', ctx.academy.id);

      if (pErr && playerUpdates.dominant_foot === 'por_definir' && pErr.code === '23514') {
        playerUpdates.dominant_foot = 'derecho';
        const retry = await ctx.supabase
          .from('players')
          .update(playerUpdates)
          .eq('id', id)
          .eq('academy_id', ctx.academy.id);
        pErr = retry.error;
      }

      if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 });
    }

    if (body.enrollment_id && (body.modality || body.amount !== undefined || body.payment_day_of_week)) {
      const enrUpdates: Record<string, unknown> = {};
      if (body.modality) enrUpdates.modality = body.modality;
      if (body.amount !== undefined && ctx.permissions.view_fees) {
        enrUpdates.amount = Number(body.amount);
      }
      if (body.payment_day_of_week && (ctx.permissions.view_fees || ctx.permissions.view_debts)) {
        enrUpdates.payment_day_of_week = Number(body.payment_day_of_week);
      }
      if (Object.keys(enrUpdates).length === 0) {
        invalidateAcademySnapshot(ctx.academy.id);
        return NextResponse.json({ ok: true });
      }

      const { error: eErr } = await ctx.supabase
        .from('enrollments')
        .update(enrUpdates)
        .eq('id', body.enrollment_id)
        .eq('academy_id', ctx.academy.id);

      if (eErr) return NextResponse.json({ error: eErr.message }, { status: 500 });
      invalidateWeeklyChargesCache(ctx.academy.id);
    }

    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando jugador' },
      { status: 500 }
    );
  }
}

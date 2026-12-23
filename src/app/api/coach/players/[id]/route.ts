import { NextResponse } from 'next/server';
import { getCoachContextForApi, invalidateWeeklyChargesCache } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { capitalizeFirst, formatPersonName, formatPositionLabel, formatUniformSize } from '@/lib/format';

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
    if (body.general_goal !== undefined) {
      playerUpdates.general_goal = capitalizeFirst(body.general_goal) || null;
    }
    if (body.uniform_size !== undefined) playerUpdates.uniform_size = formatUniformSize(body.uniform_size);

    if (Object.keys(playerUpdates).length > 0) {
      let { error: pErr } = await ctx.supabase
        .from('players')
        .update(playerUpdates)
        .eq('id', id)
        .eq('academy_id', ctx.academy.id);

      if (pErr && (pErr.code === '42703' || pErr.message?.includes('general_goal'))) {
        delete playerUpdates.general_goal;
        if (Object.keys(playerUpdates).length > 0) {
          const retry = await ctx.supabase
            .from('players')
            .update(playerUpdates)
            .eq('id', id)
            .eq('academy_id', ctx.academy.id);
          pErr = retry.error;
        } else {
          pErr = null;
        }
      }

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

    if (
      body.enrollment_id &&
      (body.modality ||
        body.billing_cycle ||
        body.amount !== undefined ||
        body.payment_day_of_week ||
        body.payment_day_of_month)
    ) {
      const enrUpdates: Record<string, unknown> = {};
      if (body.modality) enrUpdates.modality = body.modality;
      if (
        body.billing_cycle &&
        ['weekly', 'biweekly', 'monthly'].includes(body.billing_cycle) &&
        (ctx.permissions.view_fees || ctx.permissions.view_debts)
      ) {
        enrUpdates.billing_cycle = body.billing_cycle;
      }
      if (body.amount !== undefined && ctx.permissions.view_fees) {
        enrUpdates.amount = Number(body.amount);
      }
      if (body.payment_day_of_week && (ctx.permissions.view_fees || ctx.permissions.view_debts)) {
        enrUpdates.payment_day_of_week = Math.min(7, Math.max(1, Number(body.payment_day_of_week)));
      }
      if (body.payment_day_of_month && (ctx.permissions.view_fees || ctx.permissions.view_debts)) {
        enrUpdates.payment_day_of_month = Math.min(28, Math.max(1, Number(body.payment_day_of_month)));
      }
      if (Object.keys(enrUpdates).length === 0) {
        invalidateAcademySnapshot(ctx.academy.id);
        return NextResponse.json({ ok: true });
      }

      let { error: eErr } = await ctx.supabase
        .from('enrollments')
        .update(enrUpdates)
        .eq('id', body.enrollment_id)
        .eq('academy_id', ctx.academy.id);

      if (eErr && (eErr.code === '42703' || eErr.message?.includes('payment_day_of_month'))) {
        delete enrUpdates.payment_day_of_month;
        if (Object.keys(enrUpdates).length > 0) {
          const retry = await ctx.supabase
            .from('enrollments')
            .update(enrUpdates)
            .eq('id', body.enrollment_id)
            .eq('academy_id', ctx.academy.id);
          eErr = retry.error;
        } else {
          eErr = null;
        }
      }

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

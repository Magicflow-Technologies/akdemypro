import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { getTodayLimaISO } from '@/lib/dates';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

    const { id } = await context.params;
    const body = await request.json();
    const nextStatus = body.uniform_status;

    const { data: player, error: upErr } = await ctx.supabase
      .from('players')
      .update({ uniform_status: nextStatus })
      .eq('id', id)
      .eq('academy_id', ctx.academy.id)
      .select('id, uniform_size')
      .single();

    if (upErr || !player) {
      return NextResponse.json({ error: upErr?.message || 'Jugador no encontrado' }, { status: 404 });
    }

    if (nextStatus === 'pending') {
      const { data: existing } = await ctx.supabase
        .from('payment_charges')
        .select('id')
        .eq('player_id', id)
        .eq('academy_id', ctx.academy.id)
        .eq('concept', 'uniform')
        .eq('status', 'pending')
        .maybeSingle();

      if (!existing) {
        await ctx.supabase.from('payment_charges').insert({
          academy_id: ctx.academy.id,
          player_id: id,
          enrollment_id: body.enrollment_id || null,
          concept: 'uniform',
          period_label: player.uniform_size
            ? `Uniforme Talla ${player.uniform_size}`
            : 'Uniforme de Academia',
          due_date: getTodayLimaISO(),
          amount: ctx.academy.default_uniform_fee || 80,
          status: 'pending',
        });
      }
    }

    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando uniforme' },
      { status: 500 }
    );
  }
}

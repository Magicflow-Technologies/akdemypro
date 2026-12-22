import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { getTodayLimaISO } from '@/lib/dates';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!ctx.permissions.register_payments && !ctx.permissions.view_debts) {
      return NextResponse.json(
        { error: 'No tienes permiso para gestionar cobros.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { error } = await ctx.supabase.from('payment_charges').insert({
      academy_id: ctx.academy.id,
      player_id: body.playerId,
      concept: body.concept || 'uniform',
      period_label: String(body.periodLabel || 'Cobro adicional').trim(),
      due_date: body.dueDate || getTodayLimaISO(),
      amount: Number(body.amount) || 0,
      status: 'pending',
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (body.concept === 'uniform') {
      await ctx.supabase
        .from('players')
        .update({ uniform_status: 'pending' })
        .eq('id', body.playerId)
        .eq('academy_id', ctx.academy.id);
    }

    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error creando cobro' },
      { status: 500 }
    );
  }
}

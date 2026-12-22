import { NextResponse } from 'next/server';
import { getCoachContextForApi, invalidateAcademyCache } from '@/lib/academy-server';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

    const body = await request.json();
    const { error } = await ctx.supabase.from('academies').upsert(
      {
        owner_id: ctx.userId,
        name: String(body.name || '').trim(),
        coach_name: String(body.coach_name || '').trim(),
        whatsapp_phone: body.whatsapp_phone?.trim() || null,
        yape_number: body.yape_number?.trim() || null,
        plin_number: body.plin_number?.trim() || null,
        payment_holder_name: body.payment_holder_name?.trim() || body.coach_name?.trim() || null,
        default_weekly_fee: Number(body.default_weekly_fee) || 50,
        default_uniform_fee: Number(body.default_uniform_fee) || 80,
      },
      { onConflict: 'owner_id' }
    );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAcademyCache(ctx.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error guardando academia' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

    const body = await request.json();
    const { error } = await ctx.supabase
      .from('academies')
      .update({
        name: String(body.name || '').trim(),
        coach_name: String(body.coach_name || '').trim(),
        whatsapp_phone: body.whatsapp_phone?.trim() || null,
        yape_number: body.yape_number?.trim() || null,
        plin_number: body.plin_number?.trim() || null,
        payment_holder_name: body.payment_holder_name?.trim() || null,
        default_weekly_fee: Number(body.default_weekly_fee) || 50,
        default_uniform_fee: Number(body.default_uniform_fee) || 80,
      })
      .eq('id', ctx.academy.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAcademyCache(ctx.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando academia' },
      { status: 500 }
    );
  }
}

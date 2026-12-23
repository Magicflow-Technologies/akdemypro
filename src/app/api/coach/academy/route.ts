import { NextResponse } from 'next/server';
import {
  getCoachContextForApi,
  invalidateAcademyCache,
  invalidateAllAcademyAccessForAcademy,
} from '@/lib/academy-server';
import { canManageTeam } from '@/lib/permissions';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });

    const body = await request.json();
    const { data: savedAcademy, error } = await ctx.supabase
      .from('academies')
      .upsert(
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
      )
      .select('id')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (savedAcademy) {
      await ctx.supabase.from('academy_members').upsert(
        {
          academy_id: savedAcademy.id,
          user_id: ctx.userId,
          member_role: 'owner',
          full_control: true,
          view_revenue: true,
          view_fees: true,
          view_debts: true,
          register_payments: true,
          manage_attendance: true,
          manage_sports: true,
          use_ai_assistant: true,
          active: true,
        },
        { onConflict: 'academy_id,user_id', ignoreDuplicates: true }
      );
    }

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
    if (!canManageTeam(ctx.permissions)) {
      return NextResponse.json(
        { error: 'Solo el dueño o Control total puede editar los datos de la academia.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const baseUpdate = {
      name: String(body.name || '').trim(),
      coach_name: String(body.coach_name || '').trim(),
      whatsapp_phone: body.whatsapp_phone?.trim() || null,
      yape_number: body.yape_number?.trim() || null,
      plin_number: body.plin_number?.trim() || null,
      payment_holder_name: body.payment_holder_name?.trim() || null,
      default_weekly_fee: Number(body.default_weekly_fee) || 50,
      default_uniform_fee: Number(body.default_uniform_fee) || 80,
    };

    const withExtras: Record<string, unknown> = { ...baseUpdate };
    if (typeof body.auto_monthly_reports === 'boolean') {
      withExtras.auto_monthly_reports = body.auto_monthly_reports;
    }
    if (body.default_monthly_fee !== undefined && Number(body.default_monthly_fee) > 0) {
      withExtras.default_monthly_fee = Number(body.default_monthly_fee);
    }
    if (body.sport === 'futbol' || body.sport === 'voley') {
      withExtras.sport = body.sport;
    }

    let { error } = await ctx.supabase
      .from('academies')
      .update(withExtras)
      .eq('id', ctx.academy.id);

    if (
      error &&
      (error.code === '42703' ||
        error.message?.includes('auto_monthly_reports') ||
        error.message?.includes('default_monthly_fee') ||
        error.message?.includes('sport'))
    ) {
      const retry = await ctx.supabase
        .from('academies')
        .update(baseUpdate)
        .eq('id', ctx.academy.id);
      error = retry.error;
    }

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAllAcademyAccessForAcademy(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando academia' },
      { status: 500 }
    );
  }
}

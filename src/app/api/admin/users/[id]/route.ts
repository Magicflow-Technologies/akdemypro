import { NextResponse } from 'next/server';
import { getAdminContextForApi, invalidateAccountCache } from '@/lib/academy-server';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getAdminContextForApi();
    if (!ctx) return NextResponse.json({ error: 'Acceso solo para administrador' }, { status: 403 });

    const { id } = await context.params;
    const body = (await request.json()) as {
      addDays?: number;
      planStatus?: 'trial' | 'pro' | 'founder' | 'suspended';
      active?: boolean;
    };

    const { data: target, error: findErr } = await ctx.supabase
      .from('users')
      .select('id, role, plan_status, trial_ends_at')
      .eq('id', id)
      .maybeSingle();

    if (findErr || !target) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.addDays && Number(body.addDays) !== 0) {
      const currentEnd = target.trial_ends_at
        ? new Date(target.trial_ends_at).getTime()
        : Date.now();
      const baseMs = Math.max(Date.now(), currentEnd);
      updates.trial_ends_at = new Date(
        baseMs + Number(body.addDays) * 24 * 60 * 60 * 1000
      ).toISOString();
      if (target.plan_status === 'suspended') {
        updates.plan_status = 'trial';
        updates.active = true;
      }
    }

    if (body.planStatus && ['trial', 'pro', 'founder', 'suspended'].includes(body.planStatus)) {
      updates.plan_status = body.planStatus;
      updates.active = body.planStatus !== 'suspended';
    }

    if (typeof body.active === 'boolean') {
      updates.active = body.active;
    }

    const { error: upErr } = await ctx.supabase.from('users').update(updates).eq('id', id);
    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

    invalidateAccountCache(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando usuario' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { getAdminContextForApi } from '@/lib/academy-server';

export async function POST(request: Request) {
  try {
    const ctx = await getAdminContextForApi();
    if (!ctx) return NextResponse.json({ error: 'Acceso solo para administrador' }, { status: 403 });

    const body = (await request.json()) as {
      label?: string;
      trialDays?: number;
      planStatus?: 'trial' | 'pro' | 'founder';
      linkValidDays?: number;
    };

    const label = String(body.label || 'Nuevo entrenador').trim();
    const trialDays = Math.max(1, Math.min(3650, Number(body.trialDays) || 30));
    const planStatus = ['trial', 'pro', 'founder'].includes(body.planStatus || '')
      ? body.planStatus!
      : 'trial';
    const linkValidDays = Math.max(1, Math.min(90, Number(body.linkValidDays) || 7));
    const expiresAt = new Date(Date.now() + linkValidDays * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await ctx.supabase
      .from('invite_links')
      .insert({
        label,
        trial_days: trialDays,
        plan_status: planStatus,
        created_by: ctx.account.id,
        expires_at: expiresAt,
      })
      .select('*')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, invite: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error creando enlace' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await getAdminContextForApi();
    if (!ctx) return NextResponse.json({ error: 'Acceso solo para administrador' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Falta id' }, { status: 400 });

    const { error } = await ctx.supabase.from('invite_links').delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error eliminando enlace' },
      { status: 500 }
    );
  }
}

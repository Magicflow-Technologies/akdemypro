import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { PORTAL_COOKIE_NAME, signPortalSession } from '@/lib/portal-auth';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { token?: string; pin?: string };
    const token = (body.token || '').trim();
    const pin = (body.pin || '').trim();

    if (!token || !pin) {
      return NextResponse.json({ error: 'Ingresa tu PIN de 4 dígitos' }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const { data: guardian, error } = await admin
      .from('guardians')
      .select('id, portal_pin, portal_token')
      .eq('portal_token', token)
      .maybeSingle();

    if (error || !guardian) {
      return NextResponse.json({ error: 'Enlace de portal no válido' }, { status: 404 });
    }

    if (guardian.portal_pin !== pin) {
      return NextResponse.json(
        { error: 'PIN incorrecto. Verifica los 4 dígitos enviados por tu entrenador.' },
        { status: 401 }
      );
    }

    const signed = signPortalSession(guardian.id, guardian.portal_token);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(PORTAL_COOKIE_NAME, signed, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30 días recordado en el celular del padre
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error validando acceso' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(PORTAL_COOKIE_NAME);
  return response;
}

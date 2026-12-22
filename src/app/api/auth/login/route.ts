import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { verifyPassword } from '@/lib/password';
import { COACH_COOKIE_NAME, signCoachSession } from '@/lib/coach-session';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Ingresa tu correo o usuario y contraseña' },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const { data: user, error } = await admin
      .from('users')
      .select('id, email, password_hash, active')
      .eq('email', email)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message || 'Error consultando bd_academia.users' },
        { status: 500 }
      );
    }

    if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: 'Usuario/correo o contraseña incorrectos' },
        { status: 401 }
      );
    }

    const token = await signCoachSession(user.id, user.email);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(COACH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error al iniciar sesión' },
      { status: 500 }
    );
  }
}

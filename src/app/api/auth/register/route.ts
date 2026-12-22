import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { hashPassword } from '@/lib/password';
import { COACH_COOKIE_NAME, signCoachSession } from '@/lib/coach-session';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      inviteToken?: string;
      email?: string;
      password?: string;
      fullName?: string;
    };

    const inviteToken = (body.inviteToken || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const fullName = (body.fullName || '').trim() || email.split('@')[0] || 'Entrenador';

    if (!inviteToken) {
      return NextResponse.json(
        {
          error:
            'El registro solo está habilitado mediante enlace de invitación. Solicita tu prueba gratis por WhatsApp.',
        },
        { status: 403 }
      );
    }

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Ingresa un correo electrónico válido' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();

    // 1. Validar link de invitación de un solo uso
    const { data: invite, error: invErr } = await admin
      .from('invite_links')
      .select('*')
      .eq('token', inviteToken)
      .maybeSingle();

    if (invErr || !invite) {
      return NextResponse.json({ error: 'Enlace de invitación no válido.' }, { status: 404 });
    }

    if (invite.used_at || invite.used_by) {
      return NextResponse.json(
        { error: 'Este enlace de invitación ya fue utilizado. Solicita uno nuevo.' },
        { status: 410 }
      );
    }

    if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'Este enlace de invitación expiró. Solicita uno nuevo al administrador.' },
        { status: 410 }
      );
    }

    // 2. Verificar que el correo no exista
    const { data: existing } = await admin
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: 'Ese correo ya está registrado. Inicia sesión.' },
        { status: 409 }
      );
    }

    // 3. Calcular fecha fin de prueba (ej. 30 días desde hoy)
    const trialDays = Math.max(1, Number(invite.trial_days) || 30);
    const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();

    const passwordHash = hashPassword(password);
    const { data: created, error } = await admin
      .from('users')
      .insert({
        email,
        password_hash: passwordHash,
        full_name: fullName,
        role: 'coach',
        plan_status: invite.plan_status || 'trial',
        trial_ends_at: trialEndsAt,
      })
      .select('id, email')
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || 'No se pudo crear la cuenta' },
        { status: 500 }
      );
    }

    // 4. Quemar el link de invitación (un solo uso, atómico)
    await admin
      .from('invite_links')
      .update({
        used_by: created.id,
        used_at: new Date().toISOString(),
      })
      .eq('id', invite.id)
      .is('used_at', null);

    const token = await signCoachSession(created.id, created.email);
    const response = NextResponse.json({ ok: true, userId: created.id });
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
      { error: err instanceof Error ? err.message : 'Error al registrar usuario' },
      { status: 500 }
    );
  }
}

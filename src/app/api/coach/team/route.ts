import { NextResponse } from 'next/server';
import {
  getCoachContextForApi,
  invalidateAccountCache,
  invalidateAllAcademyAccessForAcademy,
} from '@/lib/academy-server';
import { canManageTeam } from '@/lib/permissions';
import { hashPassword } from '@/lib/password';
import { formatPersonName } from '@/lib/format';

export async function GET() {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!canManageTeam(ctx.permissions)) {
      return NextResponse.json({ error: 'Solo el dueño o Control total puede ver el equipo' }, { status: 403 });
    }

    const { data, error } = await ctx.supabase
      .from('academy_members')
      .select(
        'id, user_id, member_role, full_control, view_revenue, view_fees, view_debts, register_payments, manage_attendance, manage_sports, use_ai_assistant, active, created_at, users(full_name, email)'
      )
      .eq('academy_id', ctx.academy.id)
      .order('created_at', { ascending: true });

    if (error) {
      if (error.code === '42P01') {
        return NextResponse.json({ members: [], needsMigration: true });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const members = (data || []).map((m) => {
      const u = m.users as unknown as
        | { full_name: string; email: string }
        | { full_name: string; email: string }[]
        | null;
      const single = Array.isArray(u) ? u[0] : u;
      return {
        id: m.id,
        user_id: m.user_id,
        full_name: single?.full_name || 'Profesor',
        email: single?.email || '',
        member_role: m.member_role as 'owner' | 'staff',
        full_control: Boolean(m.full_control),
        view_revenue: Boolean(m.view_revenue),
        view_fees: Boolean(m.view_fees),
        view_debts: Boolean(m.view_debts),
        register_payments: Boolean(m.register_payments),
        manage_attendance: Boolean(m.manage_attendance),
        manage_sports: Boolean(m.manage_sports),
        use_ai_assistant: Boolean(m.use_ai_assistant),
        active: Boolean(m.active),
      };
    });

    return NextResponse.json({ members });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error cargando equipo' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!canManageTeam(ctx.permissions)) {
      return NextResponse.json(
        { error: 'No tienes permiso para agregar profesores' },
        { status: 403 }
      );
    }

    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      password?: string;
      full_control?: boolean;
      view_revenue?: boolean;
      view_fees?: boolean;
      view_debts?: boolean;
      register_payments?: boolean;
      manage_attendance?: boolean;
      manage_sports?: boolean;
      use_ai_assistant?: boolean;
    };

    const fullName = formatPersonName(body.fullName);
    const identifier = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
    const isUsername = /^[a-z0-9._-]{3,40}$/.test(identifier);

    if (!fullName || (!isEmail && !isUsername)) {
      return NextResponse.json(
        {
          error:
            'Ingresa un correo válido o un nombre de usuario (3 a 40 caracteres, sin espacios; letras, números, punto, guion o guion bajo).',
        },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña inicial debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

    const { data: existingUser } = await ctx.supabase
      .from('users')
      .select('id')
      .eq('email', identifier)
      .maybeSingle();

    if (existingUser) {
      return NextResponse.json(
        { error: 'Ese correo o usuario ya está registrado en AKdemypro. Elige otro.' },
        { status: 409 }
      );
    }

    // Crear cuenta del profesor (hereda suscripción del dueño de la academia)
    const { data: createdUser, error: uErr } = await ctx.supabase
      .from('users')
      .insert({
        email: identifier,
        password_hash: hashPassword(password),
        full_name: fullName,
        role: 'coach',
        plan_status: 'founder', // la vigencia real la controla el dueño de la academia
        active: true,
      })
      .select('id')
      .single();

    if (uErr || !createdUser) {
      return NextResponse.json(
        { error: uErr?.message || 'No se pudo crear el usuario del profesor' },
        { status: 500 }
      );
    }

    const fullCtrl = Boolean(body.full_control);
    const { error: mErr } = await ctx.supabase.from('academy_members').insert({
      academy_id: ctx.academy.id,
      user_id: createdUser.id,
      member_role: 'staff',
      full_control: fullCtrl,
      view_revenue: fullCtrl ? true : Boolean(body.view_revenue),
      view_fees: fullCtrl ? true : Boolean(body.view_fees),
      view_debts: fullCtrl ? true : Boolean(body.view_debts),
      register_payments: fullCtrl ? true : Boolean(body.register_payments),
      manage_attendance: fullCtrl ? true : body.manage_attendance !== false,
      manage_sports: fullCtrl ? true : body.manage_sports !== false,
      use_ai_assistant: fullCtrl ? true : body.use_ai_assistant !== false,
      active: true,
    });

    if (mErr) {
      // Revertir usuario creado si falló la tabla academy_members
      await ctx.supabase.from('users').delete().eq('id', createdUser.id);
      return NextResponse.json(
        {
          error:
            mErr.code === '42P01'
              ? 'Falta ejecutar la migración 007_academy_members_permissions.sql en Supabase Studio.'
              : mErr.message,
        },
        { status: 500 }
      );
    }

    invalidateAllAcademyAccessForAcademy(ctx.academy.id);
    return NextResponse.json({ ok: true, userId: createdUser.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error agregando profesor' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!canManageTeam(ctx.permissions)) {
      return NextResponse.json({ error: 'Sin permiso para editar equipo' }, { status: 403 });
    }

    const body = await request.json();
    const memberId = String(body.memberId || '').trim();
    if (!memberId) return NextResponse.json({ error: 'Falta memberId' }, { status: 400 });

    const { data: existing } = await ctx.supabase
      .from('academy_members')
      .select('id, user_id, member_role')
      .eq('id', memberId)
      .eq('academy_id', ctx.academy.id)
      .maybeSingle();

    if (!existing) return NextResponse.json({ error: 'Profesor no encontrado' }, { status: 404 });
    if (existing.member_role === 'owner') {
      return NextResponse.json(
        { error: 'No se pueden restringir los permisos del dueño de la academia' },
        { status: 400 }
      );
    }

    const fullCtrl = Boolean(body.full_control);
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      full_control: fullCtrl,
      view_revenue: fullCtrl ? true : Boolean(body.view_revenue),
      view_fees: fullCtrl ? true : Boolean(body.view_fees),
      view_debts: fullCtrl ? true : Boolean(body.view_debts),
      register_payments: fullCtrl ? true : Boolean(body.register_payments),
      manage_attendance: fullCtrl ? true : Boolean(body.manage_attendance),
      manage_sports: fullCtrl ? true : Boolean(body.manage_sports),
      use_ai_assistant: fullCtrl ? true : Boolean(body.use_ai_assistant),
    };
    if (typeof body.active === 'boolean') {
      updates.active = body.active;
      await ctx.supabase.from('users').update({ active: body.active }).eq('id', existing.user_id);
    }

    const { error } = await ctx.supabase
      .from('academy_members')
      .update(updates)
      .eq('id', memberId)
      .eq('academy_id', ctx.academy.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    invalidateAccountCache(existing.user_id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando permisos' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!canManageTeam(ctx.permissions)) {
      return NextResponse.json({ error: 'Sin permiso para eliminar profesores' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const memberId = searchParams.get('id');
    if (!memberId) return NextResponse.json({ error: 'Falta id' }, { status: 400 });

    const { data: existing } = await ctx.supabase
      .from('academy_members')
      .select('id, user_id, member_role')
      .eq('id', memberId)
      .eq('academy_id', ctx.academy.id)
      .maybeSingle();

    if (!existing) return NextResponse.json({ error: 'Profesor no encontrado' }, { status: 404 });
    if (existing.member_role === 'owner') {
      return NextResponse.json({ error: 'No puedes eliminar al dueño de la academia' }, { status: 400 });
    }

    await ctx.supabase
      .from('academy_members')
      .delete()
      .eq('id', memberId)
      .eq('academy_id', ctx.academy.id);

    await ctx.supabase.from('users').update({ active: false }).eq('id', existing.user_id);
    invalidateAccountCache(existing.user_id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error eliminando profesor' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { capitalizeFirst } from '@/lib/format';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json({ error: 'No tienes permiso para gestionar rutinas.' }, { status: 403 });
    }

    const body = await request.json();
    const title = capitalizeFirst(body.title);
    const description = capitalizeFirst(body.description);

    if (!title || !description) {
      return NextResponse.json(
        { error: 'Ingresa un título y descripción para la rutina.' },
        { status: 400 }
      );
    }

    const { data, error } = await ctx.supabase
      .from('routines')
      .insert({
        academy_id: ctx.academy.id,
        title,
        category: body.category || 'tecnica',
        age_group: capitalizeFirst(body.ageGroup) || 'General',
        duration_min: Math.max(1, Number(body.durationMin) || 20),
        description,
        video_url: String(body.videoUrl || '').trim() || null,
        visibility: body.visibility === 'public' ? 'public' : 'private',
        results_note: capitalizeFirst(body.resultsNote) || null,
      })
      .select('*')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true, routine: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error guardando rutina' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json({ error: 'No tienes permiso para gestionar rutinas.' }, { status: 403 });
    }

    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) return NextResponse.json({ error: 'Falta id' }, { status: 400 });

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.visibility === 'private' || body.visibility === 'public') {
      updates.visibility = body.visibility;
    }
    if (typeof body.appliedCount === 'number') {
      updates.applied_count = Math.max(0, body.appliedCount);
    }
    if (body.resultsNote !== undefined) {
      updates.results_note = String(body.resultsNote || '').trim() || null;
    }

    const { error } = await ctx.supabase
      .from('routines')
      .update(updates)
      .eq('id', id)
      .eq('academy_id', ctx.academy.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error actualizando rutina' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json({ error: 'No tienes permiso para gestionar rutinas.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Falta id' }, { status: 400 });

    const { error } = await ctx.supabase
      .from('routines')
      .delete()
      .eq('id', id)
      .eq('academy_id', ctx.academy.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error eliminando rutina' },
      { status: 500 }
    );
  }
}

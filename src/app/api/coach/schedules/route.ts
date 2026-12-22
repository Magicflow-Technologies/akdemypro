import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { capitalizeFirst } from '@/lib/format';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json({ error: 'No tienes permiso para editar horarios.' }, { status: 403 });
    }

    const body = await request.json();
    const { data: created, error } = await ctx.supabase
      .from('training_schedules')
      .insert({
        academy_id: ctx.academy.id,
        title: capitalizeFirst(body.title),
        modality: body.modality || 'group',
        day_of_week: Number(body.dayOfWeek) || 1,
        start_time: body.startTime,
        end_time: body.endTime,
        location: capitalizeFirst(body.location) || null,
      })
      .select('id')
      .single();

    if (error || !created) {
      return NextResponse.json({ error: error?.message || 'Error creando horario' }, { status: 500 });
    }

    const playerIds = Array.isArray(body.playerIds) ? body.playerIds : [];
    if (playerIds.length > 0) {
      await ctx.supabase.from('schedule_players').insert(
        playerIds.map((pid: string) => ({
          schedule_id: created.id,
          player_id: pid,
        }))
      );
    }

    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true, id: created.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error creando horario' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json({ error: 'No tienes permiso para editar horarios.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Falta id' }, { status: 400 });

    const { error } = await ctx.supabase
      .from('training_schedules')
      .delete()
      .eq('id', id)
      .eq('academy_id', ctx.academy.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error eliminando horario' },
      { status: 500 }
    );
  }
}

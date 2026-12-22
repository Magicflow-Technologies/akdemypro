import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!ctx.permissions.manage_attendance) {
      return NextResponse.json(
        { error: 'No tienes permiso para registrar asistencias.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const academyId = ctx.academy.id;
    let currentSessionId: string | null = body.sessionId || null;

    if (!currentSessionId) {
      const { data: created, error: sessErr } = await ctx.supabase
        .from('sessions')
        .insert({
          academy_id: academyId,
          schedule_id: body.scheduleId || null,
          session_date: body.sessionDate,
          title: String(body.title || 'Entrenamiento').trim(),
          modality: body.modality || 'group',
          routine_tag: body.routineTag?.trim() || null,
        })
        .select('id')
        .single();

      if (sessErr || !created) {
        return NextResponse.json(
          { error: sessErr?.message || 'Error creando sesión' },
          { status: 500 }
        );
      }
      currentSessionId = created.id;
    } else {
      await ctx.supabase
        .from('sessions')
        .update({
          title: String(body.title || 'Entrenamiento').trim(),
          modality: body.modality || 'group',
          routine_tag: body.routineTag?.trim() || null,
        })
        .eq('id', currentSessionId)
        .eq('academy_id', academyId);
    }

    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length > 0) {
      const rows = items.map((it: { playerId: string; status: string; note?: string }) => ({
        academy_id: academyId,
        session_id: currentSessionId!,
        player_id: it.playerId,
        status: it.status || 'present',
        note: it.note?.trim() || null,
      }));

      const { error: attErr } = await ctx.supabase
        .from('attendance')
        .upsert(rows, { onConflict: 'session_id,player_id' });
      if (attErr) return NextResponse.json({ error: attErr.message }, { status: 500 });
    }

    invalidateAcademySnapshot(academyId);
    return NextResponse.json({ ok: true, sessionId: currentSessionId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error guardando asistencia' },
      { status: 500 }
    );
  }
}

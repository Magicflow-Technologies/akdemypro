import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { capitalizeFirst } from '@/lib/format';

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
    const isNewSession = !currentSessionId;

    const routineId: string | null =
      typeof body.routineId === 'string' && body.routineId.trim() ? body.routineId.trim() : null;
    const focusTags: string[] = Array.isArray(body.focusTags)
      ? body.focusTags
          .map((t: unknown) => capitalizeFirst(String(t || '')))
          .filter(Boolean)
          .slice(0, 8)
      : [];
    const routineTag: string | null =
      capitalizeFirst(body.routineTag) ||
      (focusTags.length > 0 ? focusTags.join(' · ') : null);

    if (!currentSessionId) {
      const baseInsert = {
        academy_id: academyId,
        schedule_id: body.scheduleId || null,
        session_date: body.sessionDate,
        title: capitalizeFirst(body.title) || 'Entrenamiento',
        modality: body.modality || 'group',
        routine_tag: routineTag,
      };

      let { data: created, error: sessErr } = await ctx.supabase
        .from('sessions')
        .insert({
          ...baseInsert,
          routine_id: routineId,
          focus_tags: focusTags,
        })
        .select('id')
        .single();

      // Compatibilidad si aún no se ejecuta migración 009
      if (sessErr && (sessErr.code === '42703' || sessErr.message?.includes('focus_tags') || sessErr.message?.includes('routine_id'))) {
        const retry = await ctx.supabase
          .from('sessions')
          .insert(baseInsert)
          .select('id')
          .single();
        created = retry.data;
        sessErr = retry.error;
      }

      if (sessErr || !created) {
        return NextResponse.json(
          { error: sessErr?.message || 'Error creando sesión' },
          { status: 500 }
        );
      }
      currentSessionId = created.id;
    } else {
      const baseUpdate = {
        title: capitalizeFirst(body.title) || 'Entrenamiento',
        modality: body.modality || 'group',
        routine_tag: routineTag,
      };

      const { error: updErr } = await ctx.supabase
        .from('sessions')
        .update({
          ...baseUpdate,
          routine_id: routineId,
          focus_tags: focusTags,
        })
        .eq('id', currentSessionId)
        .eq('academy_id', academyId);

      if (updErr && (updErr.code === '42703' || updErr.message?.includes('focus_tags') || updErr.message?.includes('routine_id'))) {
        await ctx.supabase
          .from('sessions')
          .update(baseUpdate)
          .eq('id', currentSessionId)
          .eq('academy_id', academyId);
      }
    }

    // Si es sesión nueva con rutina elegida, sumar +1 a applied_count
    if (isNewSession && routineId) {
      const { data: rRow } = await ctx.supabase
        .from('routines')
        .select('applied_count')
        .eq('id', routineId)
        .eq('academy_id', academyId)
        .maybeSingle();
      if (rRow) {
        await ctx.supabase
          .from('routines')
          .update({ applied_count: (Number(rRow.applied_count) || 0) + 1 })
          .eq('id', routineId)
          .eq('academy_id', academyId);
      }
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

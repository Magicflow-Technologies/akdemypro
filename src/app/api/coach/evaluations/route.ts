import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { getTodayLimaISO } from '@/lib/dates';
import { clampHalfScore } from '@/lib/player-progress';

export async function POST(request: Request) {
  try {
    const ctx = await getCoachContextForApi();
    if (!ctx || !ctx.academy) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    if (!ctx.permissions.manage_sports) {
      return NextResponse.json(
        { error: 'No tienes permiso para registrar evaluaciones.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const videoUrl = String(body.videoUrl || '').trim() || null;

    const technique = clampHalfScore(body.technique, 6);
    const physical = clampHalfScore(body.physical, 6);
    const tactics = clampHalfScore(body.tactics, 6);
    const attitude = clampHalfScore(body.attitude, 8);

    const payload = {
      academy_id: ctx.academy.id,
      player_id: body.playerId,
      evaluated_at: getTodayLimaISO(),
      technique,
      physical,
      tactics,
      attitude,
      coach_note: String(body.coachNote || '').trim() || null,
      video_url: videoUrl,
      video_title:
        String(body.videoTitle || '').trim() || (videoUrl ? 'Video de entrenamiento' : null),
    };

    let { error } = await ctx.supabase.from('evaluations').insert(payload);

    // Compatibilidad si aún no se ejecuta migración 009 (columnas integer)
    if (error && error.code === '22P02') {
      const retry = await ctx.supabase.from('evaluations').insert({
        ...payload,
        technique: Math.round(technique),
        physical: Math.round(physical),
        tactics: Math.round(tactics),
        attitude: Math.round(attitude),
      });
      error = retry.error;
    }

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateAcademySnapshot(ctx.academy.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error guardando evaluación' },
      { status: 500 }
    );
  }
}

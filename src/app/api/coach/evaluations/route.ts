import { NextResponse } from 'next/server';
import { getCoachContextForApi } from '@/lib/academy-server';
import { invalidateAcademySnapshot } from '@/lib/academy-snapshot';
import { getTodayLimaISO } from '@/lib/dates';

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

    const { error } = await ctx.supabase.from('evaluations').insert({
      academy_id: ctx.academy.id,
      player_id: body.playerId,
      evaluated_at: getTodayLimaISO(),
      technique: Number(body.technique),
      physical: Number(body.physical),
      tactics: Number(body.tactics),
      attitude: Number(body.attitude),
      coach_note: String(body.coachNote || '').trim() || null,
      video_url: videoUrl,
      video_title:
        String(body.videoTitle || '').trim() || (videoUrl ? 'Video de entrenamiento' : null),
    });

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

import { NextResponse } from 'next/server';
import { COACH_COOKIE_NAME } from '@/lib/coach-session';

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(COACH_COOKIE_NAME);
  return response;
}

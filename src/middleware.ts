import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { COACH_COOKIE_NAME, verifyCoachSession } from '@/lib/coach-session';

const PUBLIC_PATHS = [
  '/login',
  '/portal',
  '/api/portal',
  '/api/auth',
  '/registro',
  '/api/public',
  '/invitacion',
  '/setup',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/icons/') ||
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    pathname === '/offline.html' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/icon.svg'
  ) {
    return NextResponse.next();
  }

  if (!isSupabaseConfigured()) {
    if (pathname === '/setup') {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL('/setup', request.url));
  }

  const sessionToken = request.cookies.get(COACH_COOKIE_NAME)?.value;
  const session = await verifyCoachSession(sessionToken);

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!session && !isPublic) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (session && (pathname === '/login' || pathname === '/')) {
    return NextResponse.redirect(new URL('/hoy', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};

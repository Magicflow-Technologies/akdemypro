import crypto from 'crypto';

export const PORTAL_COOKIE_NAME = 'canchapro_portal_session';

function getSecret(): string {
  return (
    process.env.PORTAL_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-fallback-secret-change-in-production'
  );
}

export function signPortalSession(guardianId: string, portalToken: string): string {
  const payload = `${guardianId}.${portalToken}`;
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyPortalSession(
  cookieValue: string | undefined,
  expectedToken: string
): { guardianId: string } | null {
  if (!cookieValue) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 3) return null;
  const [guardianId, token, sig] = parts;
  if (token !== expectedToken) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(`${guardianId}.${token}`)
    .digest('hex');

  try {
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expectedSig, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
  } catch {
    return null;
  }

  return { guardianId };
}

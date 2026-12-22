import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { InviteRegisterForm } from '@/components/public/InviteRegisterForm';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminSupabaseClient();

  const { data: invite } = await admin
    .from('invite_links')
    .select('id, token, label, trial_days, plan_status, used_at, expires_at')
    .eq('token', token)
    .maybeSingle();

  const isInvalid = !invite;
  const isUsed = Boolean(invite?.used_at);
  const isExpired = Boolean(
    invite?.expires_at && new Date(invite.expires_at).getTime() < Date.now()
  );

  if (isInvalid || isUsed || isExpired) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-emerald-950 via-slate-900 to-slate-950 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-3xl p-7 shadow-2xl text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {isUsed
              ? 'Este enlace ya fue utilizado'
              : isExpired
              ? 'Este enlace de invitación expiró'
              : 'Enlace de invitación no válido'}
          </h1>
          <p className="text-sm text-slate-500">
            Los enlaces de invitación de AKdemypro son de un solo uso. Si ya creaste tu cuenta, inicia sesión normalmente o solicita un nuevo enlace por WhatsApp.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
          >
            Ir a Iniciar Sesión
          </Link>
        </div>
      </main>
    );
  }

  return (
    <InviteRegisterForm
      token={invite.token}
      label={invite.label}
      trialDays={Number(invite.trial_days) || 30}
      planStatus={invite.plan_status}
    />
  );
}

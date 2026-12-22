import { notFound } from 'next/navigation';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { PublicRegistrationForm } from '@/components/public/PublicRegistrationForm';

export const dynamic = 'force-dynamic';

export default async function PublicRegistrationPage({
  params,
}: {
  params: Promise<{ academyId: string }>;
}) {
  const { academyId } = await params;
  const admin = createAdminSupabaseClient();

  const { data: academy } = await admin
    .from('academies')
    .select('id, name, coach_name, whatsapp_phone, default_weekly_fee, default_uniform_fee')
    .eq('id', academyId)
    .maybeSingle();

  if (!academy) {
    notFound();
  }

  return (
    <PublicRegistrationForm
      academy={{
        id: academy.id,
        name: academy.name,
        coach_name: academy.coach_name,
        whatsapp_phone: academy.whatsapp_phone,
        default_weekly_fee: Number(academy.default_weekly_fee || 50),
        default_uniform_fee: Number(academy.default_uniform_fee || 80),
      }}
    />
  );
}

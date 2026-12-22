import { requireCoachAcademy } from '@/lib/academy-server';
import { AcademiaClient } from '@/components/coach/AcademiaClient';

export const dynamic = 'force-dynamic';

export default async function AcademiaPage() {
  const { academy, account, permissions } = await requireCoachAcademy();

  return (
    <AcademiaClient
      academy={academy}
      accountName={account.full_name}
      accountEmail={account.email}
      permissions={permissions}
    />
  );
}

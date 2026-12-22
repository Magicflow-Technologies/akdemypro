import { requireAdminUser } from '@/lib/academy-server';
import {
  AdminDashboardClient,
  type AdminInviteRow,
  type AdminUserRow,
} from '@/components/admin/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const { supabase, account } = await requireAdminUser();

  const [invitesRes, usersRes, academiesRes, playersRes] = await Promise.all([
    supabase
      .from('invite_links')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('users')
      .select('id, email, full_name, role, active, plan_status, trial_ends_at, created_at')
      .order('created_at', { ascending: false }),
    supabase.from('academies').select('id, owner_id, name, coach_name, whatsapp_phone'),
    supabase.from('players').select('academy_id').eq('active', true),
  ]);

  const academyByOwner = new Map(
    (academiesRes.data || []).map((a) => [a.owner_id, a])
  );
  const playerCountByAcademy = new Map<string, number>();
  for (const p of playersRes.data || []) {
    playerCountByAcademy.set(p.academy_id, (playerCountByAcademy.get(p.academy_id) || 0) + 1);
  }

  const userEmailById = new Map((usersRes.data || []).map((u) => [u.id, u.email]));

  const invites: AdminInviteRow[] = (invitesRes.data || []).map((inv) => ({
    id: inv.id,
    token: inv.token,
    label: inv.label,
    trial_days: Number(inv.trial_days) || 30,
    plan_status: inv.plan_status,
    used_at: inv.used_at,
    used_by_email: inv.used_by ? userEmailById.get(inv.used_by) || null : null,
    expires_at: inv.expires_at,
    created_at: inv.created_at,
  }));

  const users: AdminUserRow[] = (usersRes.data || []).map((u) => {
    const ac = academyByOwner.get(u.id);
    return {
      id: u.id,
      email: u.email,
      full_name: u.full_name,
      role: u.role,
      active: u.active !== false,
      plan_status: u.plan_status || 'trial',
      trial_ends_at: u.trial_ends_at || null,
      created_at: u.created_at,
      academy_name: ac?.name || null,
      whatsapp_phone: ac?.whatsapp_phone || null,
      player_count: ac ? playerCountByAcademy.get(ac.id) || 0 : 0,
    };
  });

  return (
    <AdminDashboardClient
      adminName={account.full_name}
      invites={invites}
      users={users}
    />
  );
}

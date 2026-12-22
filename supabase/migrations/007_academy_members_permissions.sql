-- ==============================================================================
-- Migración 007: Multi-profesor por academia con permisos granulares
-- Permite que varios entrenadores accedan a la misma academia y el dueño controle
-- quién puede ver ingresos, tarifas, deudas, cobros, asistencias, fútbol e IA.
-- Ejecutar en Supabase Studio -> SQL Editor
-- ==============================================================================

create table if not exists bd_academia.academy_members (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  user_id uuid not null references bd_academia.users(id) on delete cascade,
  member_role text not null default 'staff' check (member_role in ('owner', 'staff')),
  full_control boolean not null default false,
  view_revenue boolean not null default false,
  view_fees boolean not null default false,
  view_debts boolean not null default false,
  register_payments boolean not null default false,
  manage_attendance boolean not null default true,
  manage_sports boolean not null default true,
  use_ai_assistant boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (academy_id, user_id)
);

create index if not exists idx_academy_members_user on bd_academia.academy_members(user_id);
create index if not exists idx_academy_members_academy on bd_academia.academy_members(academy_id);

alter table bd_academia.academy_members enable row level security;
grant all on table bd_academia.academy_members to service_role;
revoke all on table bd_academia.academy_members from anon, authenticated;

-- Registrar automáticamente a todos los dueños actuales en academy_members con control total
insert into bd_academia.academy_members (
  academy_id, user_id, member_role,
  full_control, view_revenue, view_fees, view_debts,
  register_payments, manage_attendance, manage_sports, use_ai_assistant, active
)
select
  a.id, a.owner_id, 'owner',
  true, true, true, true,
  true, true, true, true, true
from bd_academia.academies a
on conflict (academy_id, user_id) do nothing;

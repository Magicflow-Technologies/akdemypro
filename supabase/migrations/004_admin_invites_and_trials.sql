-- ==============================================================================
-- Migración 004: Links de invitación de un solo uso + Control de prueba (30 días)
-- Ejecutar en Supabase Studio -> SQL Editor
-- ==============================================================================

-- 1. Agregar control de plan y fecha de vencimiento de prueba en bd_academia.users
alter table bd_academia.users
  add column if not exists plan_status text not null default 'trial'
    check (plan_status in ('trial', 'pro', 'founder', 'suspended')),
  add column if not exists trial_ends_at timestamptz not null default (now() + interval '30 days');

-- 2. Tabla de links de invitación de un solo uso
create table if not exists bd_academia.invite_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  label text not null default 'Nuevo entrenador',
  trial_days int not null default 30 check (trial_days >= 1),
  plan_status text not null default 'trial' check (plan_status in ('trial', 'pro', 'founder')),
  created_by uuid references bd_academia.users(id) on delete set null,
  used_by uuid references bd_academia.users(id) on delete set null,
  used_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

create index if not exists idx_invite_links_token on bd_academia.invite_links(token);

alter table bd_academia.invite_links enable row level security;
grant all on table bd_academia.invite_links to service_role;
revoke all on table bd_academia.invite_links from anon, authenticated;

-- 3. Asegurar que ÚNICAMENTE mquicanio@gmail.com tenga rol admin
update bd_academia.users
set role = 'coach'
where role = 'admin' and lower(email) <> 'mquicanio@gmail.com';

update bd_academia.users
set role = 'admin', plan_status = 'founder'
where lower(email) = 'mquicanio@gmail.com';

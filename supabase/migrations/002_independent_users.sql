-- ==============================================================================
-- Migración 002: Usuarios independientes en bd_academia.users
-- Ejecutar en Supabase Studio -> SQL Editor (si ya ejecutaste 001_etapa1_schema.sql)
-- Desacopla completamente la academia de auth.users de otros sistemas del VPS.
-- ==============================================================================

create table if not exists bd_academia.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  full_name text not null default 'Entrenador',
  role text not null default 'coach' check (role in ('coach', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bd_academia_users_email on bd_academia.users(lower(email));

-- Quitar la llave foránea hacia auth.users en academies y apuntarla a bd_academia.users
alter table bd_academia.academies
  drop constraint if exists academies_owner_id_fkey;

alter table bd_academia.academies
  add constraint academies_owner_id_fkey
  foreign key (owner_id) references bd_academia.users(id) on delete cascade;

-- RLS activo (bloquea acceso público con anon; el servidor Next.js opera con service_role tras validar sesión propia)
alter table bd_academia.users enable row level security;

grant all on table bd_academia.users to service_role;
revoke all on table bd_academia.users from anon, authenticated;

-- Garantizar permisos completos a service_role en todo el schema bd_academia
grant usage on schema bd_academia to service_role;
grant all on all tables in schema bd_academia to service_role;
grant all on all sequences in schema bd_academia to service_role;

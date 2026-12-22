-- ==============================================================================
-- Migración 005: Semilla Etapa 2 — Biblioteca de Rutinas y Estrategias
-- Soporta rutinas privadas del entrenador y públicas (para futura red/comunidad)
-- Ejecutar en Supabase Studio -> SQL Editor
-- ==============================================================================

create table if not exists bd_academia.routines (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  title text not null,
  category text not null default 'tecnica'
    check (category in ('tecnica', 'fisico', 'tactica', 'arquero', 'partido', 'calentamiento', 'otro')),
  age_group text not null default 'General',
  duration_min int not null default 20 check (duration_min >= 1),
  description text not null,
  video_url text,
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  applied_count int not null default 0,
  results_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_routines_academy on bd_academia.routines(academy_id, created_at desc);
create index if not exists idx_routines_visibility on bd_academia.routines(visibility);

alter table bd_academia.routines enable row level security;
grant all on table bd_academia.routines to service_role;
revoke all on table bd_academia.routines from anon, authenticated;

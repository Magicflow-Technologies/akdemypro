-- ============================================================================
-- AKdemypro - Migración 009:
-- 1) Stats en pasos de 0.5 (numeric 3,1 de 1.0 a 10.0)
-- 2) Sesiones conectadas a Rutinas y Etiquetas rápidas (focus_tags)
-- 3) Informes Mensuales IA + Proyección por edad (player_monthly_reports)
-- 4) Opción de generación automática mensual por academia
-- Ejecutar en Supabase Studio -> SQL Editor
-- ============================================================================

-- 1. Ampliar stats de evaluaciones a decimales de medio punto (1.0 a 10.0)
alter table bd_academia.evaluations
  alter column technique type numeric(3, 1) using technique::numeric(3, 1),
  alter column physical type numeric(3, 1) using physical::numeric(3, 1),
  alter column tactics type numeric(3, 1) using tactics::numeric(3, 1),
  alter column attitude type numeric(3, 1) using attitude::numeric(3, 1);

-- 2. Conectar sesiones de entrenamiento con Biblioteca de Rutinas y etiquetas trabajadas
alter table bd_academia.sessions
  add column if not exists routine_id uuid references bd_academia.routines(id) on delete set null,
  add column if not exists focus_tags text[] not null default '{}';

create index if not exists idx_sessions_routine
  on bd_academia.sessions (routine_id);

-- 3. Opción en academia para generar reportes mensuales IA automáticamente
alter table bd_academia.academies
  add column if not exists auto_monthly_reports boolean not null default false;

-- 4. Tabla de Informes Mensuales IA + Proyección del Jugador (visible en Portal de Padres y Ficha 360°)
create table if not exists bd_academia.player_monthly_reports (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  month_key text not null, -- formato YYYY-MM
  projection_level text not null default 'desarrollo'
    check (projection_level in ('destacada', 'crecimiento', 'desarrollo', 'refuerzo')),
  projection_title text not null,
  parent_summary text not null,
  strengths text[] not null default '{}',
  focus_areas text[] not null default '{}',
  coach_private_note text,
  metrics_snapshot jsonb,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_id, month_key)
);

create index if not exists idx_monthly_reports_academy_month
  on bd_academia.player_monthly_reports (academy_id, month_key desc);

create index if not exists idx_monthly_reports_player_month
  on bd_academia.player_monthly_reports (player_id, month_key desc);

grant all on table bd_academia.player_monthly_reports to service_role;
grant select, insert, update, delete on table bd_academia.player_monthly_reports to authenticated;

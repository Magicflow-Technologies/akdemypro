-- ==============================================================================
-- AKdemypro — Migración Etapa 1 (Schema: bd_academia, Auth 100% Independiente)
-- Compatible con Supabase Autoalojado (Self-Hosted) compartido con otros sistemas.
-- NO usa auth.users; todos los usuarios viven en bd_academia.users.
--
-- IMPORTANTE EN SUPABASE SELF-HOSTED (PostgREST):
--   PGRST_DB_SCHEMAS=public,storage,graphql_public,bd_academia
-- ==============================================================================

create schema if not exists bd_academia;

grant usage on schema bd_academia to service_role;
alter default privileges in schema bd_academia
  grant all on tables to service_role;
alter default privileges in schema bd_academia
  grant all on sequences to service_role;

-- 0. USUARIOS INDEPENDIENTES DE LA ACADEMIA (Sin cruzar con auth.users)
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

-- 1. ACADEMIAS / ENTRENADORES (Raíz multi-tenant desde Día 1)
create table if not exists bd_academia.academies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references bd_academia.users(id) on delete cascade,
  name text not null,
  coach_name text not null,
  logo_url text,
  whatsapp_phone text,
  yape_number text,
  plin_number text,
  payment_holder_name text,
  default_weekly_fee numeric(10,2) not null default 50.00,
  default_uniform_fee numeric(10,2) not null default 80.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id)
);

-- 2. TUTORES / FAMILIAS (Soporta 1 padre -> N hijos: gemelos y hermanos)
create table if not exists bd_academia.guardians (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  full_name text not null,
  whatsapp_phone text not null,
  portal_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  portal_pin text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_guardians_academy on bd_academia.guardians(academy_id);
create index if not exists idx_guardians_token on bd_academia.guardians(portal_token);

-- 3. JUGADORES (Con campos reservados para Etapa 3 Scouting con doble consentimiento)
create table if not exists bd_academia.players (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  full_name text not null,
  photo_url text,
  birth_date date,
  category text not null default 'adolescente' check (category in ('nino', 'adolescente', 'adulto')),
  position text not null default 'Por definir',
  dominant_foot text not null default 'por_definir' check (dominant_foot in ('derecho', 'izquierdo', 'ambidiestro', 'por_definir')),
  height_cm numeric(5,1),
  weight_kg numeric(5,1),
  uniform_size text,
  uniform_status text not null default 'none' check (uniform_status in ('none', 'pending', 'paid', 'delivered')),
  active boolean not null default true,
  scouting_opt_in_coach boolean not null default false,
  scouting_consent_guardian boolean not null default false,
  is_public_showcase boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_players_academy on bd_academia.players(academy_id);

-- 4. RELACIÓN N:M TUTORES <-> JUGADORES
create table if not exists bd_academia.guardian_players (
  guardian_id uuid not null references bd_academia.guardians(id) on delete cascade,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  relationship text not null default 'Padre/Madre',
  primary key (guardian_id, player_id)
);

create index if not exists idx_guardian_players_player on bd_academia.guardian_players(player_id);

-- 5. INSCRIPCIONES / PLANES
create table if not exists bd_academia.enrollments (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  modality text not null default 'group' check (modality in ('group', 'private', 'both')),
  billing_cycle text not null default 'weekly' check (billing_cycle in ('weekly', 'biweekly', 'monthly', 'session_pack')),
  amount numeric(10,2) not null default 50.00,
  payment_day_of_week int not null default 1 check (payment_day_of_week between 1 and 7),
  start_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_enrollments_academy on bd_academia.enrollments(academy_id);
create index if not exists idx_enrollments_player on bd_academia.enrollments(player_id);

-- 6. HORARIOS SEMANALES FIJOS
create table if not exists bd_academia.training_schedules (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  title text not null,
  modality text not null default 'group' check (modality in ('group', 'private')),
  day_of_week int not null check (day_of_week between 1 and 7),
  start_time time not null,
  end_time time not null,
  location text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_schedules_academy_day on bd_academia.training_schedules(academy_id, day_of_week);

-- 7. ALUMNOS ASIGNADOS A CADA HORARIO
create table if not exists bd_academia.schedule_players (
  schedule_id uuid not null references bd_academia.training_schedules(id) on delete cascade,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  primary key (schedule_id, player_id)
);

-- 8. SESIONES REALES DE ENTRENAMIENTO
create table if not exists bd_academia.sessions (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  schedule_id uuid references bd_academia.training_schedules(id) on delete set null,
  session_date date not null default current_date,
  title text not null,
  modality text not null default 'group' check (modality in ('group', 'private')),
  notes text,
  routine_tag text,
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_academy_date on bd_academia.sessions(academy_id, session_date desc);

-- 9. ASISTENCIA POR SESIÓN
create table if not exists bd_academia.attendance (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  session_id uuid not null references bd_academia.sessions(id) on delete cascade,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  status text not null default 'present' check (status in ('present', 'absent', 'excused')),
  note text,
  created_at timestamptz not null default now(),
  unique (session_id, player_id)
);

create index if not exists idx_attendance_player on bd_academia.attendance(player_id);

-- 10. COBROS GENERADOS
create table if not exists bd_academia.payment_charges (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  enrollment_id uuid references bd_academia.enrollments(id) on delete set null,
  concept text not null default 'weekly_pack' check (concept in ('weekly_pack', 'uniform', 'other')),
  period_label text not null,
  period_start date,
  period_end date,
  due_date date not null,
  amount numeric(10,2) not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'partial', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (enrollment_id, period_start)
);

create index if not exists idx_charges_academy_status on bd_academia.payment_charges(academy_id, status, due_date);
create index if not exists idx_charges_player on bd_academia.payment_charges(player_id);

-- 11. PAGOS REGISTRADOS
create table if not exists bd_academia.payments (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  charge_id uuid references bd_academia.payment_charges(id) on delete set null,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  guardian_id uuid references bd_academia.guardians(id) on delete set null,
  amount numeric(10,2) not null,
  method text not null default 'yape' check (method in ('yape', 'plin', 'cash', 'transfer')),
  receipt_url text,
  paid_at timestamptz not null default now(),
  notes text
);

create index if not exists idx_payments_academy_date on bd_academia.payments(academy_id, paid_at desc);
create index if not exists idx_payments_player on bd_academia.payments(player_id);

-- 12. EVALUACIONES QUINCENALES
create table if not exists bd_academia.evaluations (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  player_id uuid not null references bd_academia.players(id) on delete cascade,
  evaluated_at date not null default current_date,
  technique int not null check (technique between 1 and 10),
  physical int not null check (physical between 1 and 10),
  tactics int not null check (tactics between 1 and 10),
  attitude int not null check (attitude between 1 and 10),
  coach_note text,
  video_url text,
  video_title text,
  created_at timestamptz not null default now()
);

create index if not exists idx_evaluations_player_date on bd_academia.evaluations(player_id, evaluated_at desc);

-- Seguridad: habilitar RLS en todas las tablas (bloquea acceso anónimo directo;
-- el backend de Next.js accede con service_role únicamente tras verificar sesión propia).
alter table bd_academia.users enable row level security;
alter table bd_academia.academies enable row level security;
alter table bd_academia.guardians enable row level security;
alter table bd_academia.players enable row level security;
alter table bd_academia.guardian_players enable row level security;
alter table bd_academia.enrollments enable row level security;
alter table bd_academia.training_schedules enable row level security;
alter table bd_academia.schedule_players enable row level security;
alter table bd_academia.sessions enable row level security;
alter table bd_academia.attendance enable row level security;
alter table bd_academia.payment_charges enable row level security;
alter table bd_academia.payments enable row level security;
alter table bd_academia.evaluations enable row level security;

grant all on all tables in schema bd_academia to service_role;
grant all on all sequences in schema bd_academia to service_role;

-- STORAGE BUCKETS
insert into storage.buckets (id, name, public)
values ('payment-receipts', 'payment-receipts', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('academy-assets', 'academy-assets', true)
on conflict (id) do nothing;

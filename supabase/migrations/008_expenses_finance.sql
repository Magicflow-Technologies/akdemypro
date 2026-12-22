-- ============================================================================
-- AKdemypro - Migración 008: Registro de Gastos / Salidas y Administración Financiera
-- Ejecutar en Supabase Studio -> SQL Editor
-- ============================================================================

create table if not exists bd_academia.expenses (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references bd_academia.academies(id) on delete cascade,
  title text not null,
  category text not null default 'otro'
    check (category in ('cancha', 'material', 'profesores', 'uniformes', 'marketing', 'transporte', 'servicios', 'otro')),
  amount numeric(10, 2) not null check (amount >= 0),
  method text not null default 'yape'
    check (method in ('yape', 'plin', 'cash', 'transfer')),
  expense_date date not null default current_date,
  notes text,
  created_by uuid references bd_academia.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_academy_date
  on bd_academia.expenses (academy_id, expense_date desc, created_at desc);

grant all on table bd_academia.expenses to service_role;
grant select, insert, update, delete on table bd_academia.expenses to authenticated;

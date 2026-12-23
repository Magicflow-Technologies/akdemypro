-- ============================================================================
-- AKdemypro - Migración 010:
-- 1) Objetivo general del jugador (players.general_goal)
-- 2) Cobros mixtos: Semanal, Quincenal y Mensual (enrollments.payment_day_of_month)
-- 3) Mensualidad base por academia (academies.default_monthly_fee)
-- Ejecutar en Supabase Studio -> SQL Editor
-- ============================================================================

-- 1. Objetivo general del jugador (ej. "Mantenerme en forma", "Copa Perú", "Fútbol profesional")
alter table bd_academia.players
  add column if not exists general_goal text;

-- 2. Día de pago del mes (1 a 28) para planes mensuales
alter table bd_academia.enrollments
  add column if not exists payment_day_of_month int not null default 1
    check (payment_day_of_month between 1 and 28);

-- 3. Mensualidad base por defecto de la academia
alter table bd_academia.academies
  add column if not exists default_monthly_fee numeric(10, 2) not null default 180.00;

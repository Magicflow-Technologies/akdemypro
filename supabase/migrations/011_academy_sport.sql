-- ============================================================================
-- AKdemypro - Migración 011: Soporte Multi-Deporte (Fútbol y Vóley)
-- Ejecutar en Supabase Studio -> SQL Editor
-- ============================================================================

alter table bd_academia.academies
  add column if not exists sport text not null default 'futbol'
    check (sport in ('futbol', 'voley'));

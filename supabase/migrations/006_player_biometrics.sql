-- ==============================================================================
-- Migración 006: Estatura (cm) y Peso (kg) opcionales en jugadores y evaluaciones
-- Ejecutar en Supabase Studio -> SQL Editor
-- ==============================================================================

alter table bd_academia.players
  add column if not exists height_cm numeric(5,1) check (height_cm is null or (height_cm >= 50 and height_cm <= 240)),
  add column if not exists weight_kg numeric(5,1) check (weight_kg is null or (weight_kg >= 10 and weight_kg <= 160));

-- También opcional en evaluaciones para historial futuro de crecimiento
alter table bd_academia.evaluations
  add column if not exists height_cm numeric(5,1),
  add column if not exists weight_kg numeric(5,1);

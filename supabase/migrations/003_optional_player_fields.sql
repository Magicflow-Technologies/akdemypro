-- ==============================================================================
-- Migración 003: Permitir "por_definir" en pierna hábil para registro por padres
-- Ejecutar en Supabase Studio -> SQL Editor
-- ==============================================================================

alter table bd_academia.players
  drop constraint if exists players_dominant_foot_check;

alter table bd_academia.players
  add constraint players_dominant_foot_check
  check (dominant_foot in ('derecho', 'izquierdo', 'ambidiestro', 'por_definir'));

alter table bd_academia.players
  alter column dominant_foot set default 'por_definir';

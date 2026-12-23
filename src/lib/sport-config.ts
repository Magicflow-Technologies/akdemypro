import type { AcademySport, RoutineCategory } from '@/types/database';

export interface SportConfig {
  key: AcademySport;
  label: string;
  noun: string;
  emoji: string;
  limbLabel: string;
  limbShort: string;
  positions: { value: string; label: string }[];
  focusTags: string[];
  goalPresets: string[];
  routineCategoryLabels: Record<RoutineCategory, string>;
  pillarHints: {
    technique: string;
    physical: string;
    tactics: string;
    attitude: string;
  };
  evalAiPlaceholder: string;
  attendanceDetailPlaceholder: string;
  coachNotePlaceholder: string;
  quickChatExample: string;
  routineChatExample: string;
}

const FUTBOL_CONFIG: SportConfig = {
  key: 'futbol',
  label: 'Fútbol',
  noun: 'fútbol',
  emoji: '⚽',
  limbLabel: 'Pierna hábil',
  limbShort: 'Pierna',
  positions: [
    { value: 'General', label: 'General / Polifuncional' },
    { value: 'Arquero', label: 'Arquero' },
    { value: 'Defensa', label: 'Defensa' },
    { value: 'Mediocampista', label: 'Mediocampista' },
    { value: 'Extremo', label: 'Extremo' },
    { value: 'Delantero', label: 'Delantero' },
  ],
  focusTags: [
    'Técnica',
    'Definición',
    'Control y pase',
    'Físico',
    'Táctica',
    'Arquero',
    'Partido',
    'Calentamiento',
  ],
  goalPresets: [
    'Formación base y diversión',
    'Mantenerme en forma / Salud',
    'Mejorar técnica y nivel competitivo',
    'Prepararme para Copa Perú / Ligas',
    'Pruebas en club / Fútbol profesional',
  ],
  routineCategoryLabels: {
    tecnica: 'Técnica',
    fisico: 'Físico',
    tactica: 'Táctica',
    arquero: 'Arquero',
    partido: 'Partido',
    calentamiento: 'Calentamiento',
    otro: 'Otro',
  },
  pillarHints: {
    technique: 'Control, pase, conducción, remate',
    physical: 'Velocidad, resistencia, coordinación',
    tactics: 'Ubicación, lectura, decisiones',
    attitude: 'Puntualidad, esfuerzo, respeto',
  },
  evalAiPlaceholder:
    'Ej. Mejoró bastante en control y remate, en físico sigue igual, le falta perfilarse y siempre llega puntual...',
  attendanceDetailPlaceholder: 'Detalle opcional (ej. Control orientado y remate cruzado)',
  coachNotePlaceholder:
    'Ej. Mejoró el control orientado; el próximo mes trabajaremos perfil izquierdo.',
  quickChatExample: 'Cambia a Mateo a extremo y pierna zurda',
  routineChatExample:
    'Guarda esta rutina de definición Sub-14: control orientado y remate cruzado, 20 min, privada',
};

const VOLEY_CONFIG: SportConfig = {
  key: 'voley',
  label: 'Vóley',
  noun: 'vóley',
  emoji: '🏐',
  limbLabel: 'Mano hábil',
  limbShort: 'Mano',
  positions: [
    { value: 'General', label: 'General / Polifuncional' },
    { value: 'Armador(a)', label: 'Armador(a)' },
    { value: 'Punta / Atacante', label: 'Punta / Atacante' },
    { value: 'Central', label: 'Central' },
    { value: 'Opuesto(a)', label: 'Opuesto(a)' },
    { value: 'Líbero', label: 'Líbero' },
  ],
  focusTags: [
    'Saque',
    'Recepción',
    'Armado',
    'Ataque / Mate',
    'Bloqueo',
    'Defensa',
    'Físico',
    'Partido',
  ],
  goalPresets: [
    'Formación base y diversión',
    'Mantenerme en forma / Salud',
    'Mejorar técnica y nivel competitivo',
    'Prepararme para Ligas / Selección',
    'Pruebas en club / Liga Nacional',
  ],
  routineCategoryLabels: {
    tecnica: 'Técnica (Saque/Recep.)',
    fisico: 'Físico y Salto',
    tactica: 'Táctica y Rotación',
    arquero: 'Defensa / Líbero',
    partido: 'Partido / Set',
    calentamiento: 'Calentamiento',
    otro: 'Otro',
  },
  pillarHints: {
    technique: 'Saque, recepción, armado, ataque y bloqueo',
    physical: 'Salto, agilidad, potencia y resistencia',
    tactics: 'Rotación, lectura de bloqueo y cobertura',
    attitude: 'Puntualidad, comunicación y trabajo en equipo',
  },
  evalAiPlaceholder:
    'Ej. Mejoró mucho en recepción y saque flotante, le falta potencia en el salto y siempre apoya al equipo...',
  attendanceDetailPlaceholder: 'Detalle opcional (ej. Recepción de saque flotante y ataque por zona 4)',
  coachNotePlaceholder:
    'Ej. Mejoró la recepción baja; el próximo mes trabajaremos coordinación de bloqueo.',
  quickChatExample: 'Cambia a Lucía a posición punta y mano izquierda',
  routineChatExample:
    'Guarda esta rutina de recepción Sub-14: saque dirigido y pase a zona 3, 20 min, privada',
};

export function normalizeSport(sport?: string | null): AcademySport {
  return sport === 'voley' ? 'voley' : 'futbol';
}

export function getSportConfig(sport?: string | null): SportConfig {
  return normalizeSport(sport) === 'voley' ? VOLEY_CONFIG : FUTBOL_CONFIG;
}

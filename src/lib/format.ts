const LOWERCASE_NAME_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'do']);

/**
 * Formatea nombres propios en español ("maycol quicaño quispe" -> "Maycol Quicaño Quispe").
 */
export function formatPersonName(raw: string | null | undefined): string {
  const clean = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean) return '';

  return clean
    .split(' ')
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && LOWERCASE_NAME_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Primera letra en mayúscula preservando el resto limpio ("extremo derecho" -> "Extremo derecho").
 */
export function capitalizeFirst(raw: string | null | undefined): string {
  const clean = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function formatUniformSize(raw: string | null | undefined): string | null {
  const clean = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean) return null;
  return clean.toUpperCase();
}

export function formatCategoryLabel(category: string | null | undefined): string {
  switch ((category || '').toLowerCase()) {
    case 'nino':
      return 'Niño';
    case 'adolescente':
      return 'Adolescente';
    case 'adulto':
      return 'Adulto';
    default:
      return capitalizeFirst(category) || 'General';
  }
}

export function formatDominantFootLabel(foot: string | null | undefined): string {
  switch ((foot || '').toLowerCase()) {
    case 'derecho':
      return 'Derecho';
    case 'izquierdo':
      return 'Izquierdo';
    case 'ambidiestro':
      return 'Ambidiestro';
    case 'por_definir':
      return 'Por definir';
    default:
      return capitalizeFirst(foot) || 'Por definir';
  }
}

export function formatModalityLabel(modality: string | null | undefined): string {
  switch ((modality || '').toLowerCase()) {
    case 'group':
      return 'Grupal';
    case 'private':
      return 'Personalizado (1 a 1)';
    case 'both':
      return 'Grupal + Personalizado';
    default:
      return capitalizeFirst(modality) || 'Grupal';
  }
}

export function formatBillingCycleLabel(cycle: string | null | undefined): string {
  switch ((cycle || '').toLowerCase()) {
    case 'monthly':
      return 'Mensual';
    case 'biweekly':
      return 'Quincenal';
    case 'weekly':
    default:
      return 'Semanal';
  }
}

export function formatBillingCycleShort(cycle: string | null | undefined): string {
  switch ((cycle || '').toLowerCase()) {
    case 'monthly':
      return '/mes';
    case 'biweekly':
      return '/quinc';
    case 'weekly':
    default:
      return '/sem';
  }
}

export const PLAYER_GOAL_PRESETS = [
  'Formación base y diversión',
  'Mantenerme en forma / Salud',
  'Mejorar técnica y nivel competitivo',
  'Prepararme para Copa Perú / Ligas',
  'Pruebas en club / Fútbol profesional',
] as const;

export function formatPaymentMethodLabel(method: string | null | undefined): string {
  switch ((method || '').toLowerCase()) {
    case 'yape':
      return 'Yape';
    case 'plin':
      return 'Plin';
    case 'cash':
      return 'Efectivo';
    case 'transfer':
      return 'Transferencia';
    default:
      return capitalizeFirst(method) || 'Yape';
  }
}

export function formatPositionLabel(position: string | null | undefined): string {
  const clean = String(position || '').trim();
  if (!clean) return 'Por definir';
  return capitalizeFirst(clean);
}

export function formatExpenseCategoryLabel(category: string | null | undefined): string {
  switch ((category || '').toLowerCase()) {
    case 'cancha':
      return 'Alquiler de cancha';
    case 'material':
      return 'Material deportivo';
    case 'profesores':
      return 'Pago a profesores';
    case 'uniformes':
      return 'Uniformes / Indumentaria';
    case 'marketing':
      return 'Marketing y publicidad';
    case 'transporte':
      return 'Transporte';
    case 'servicios':
      return 'Servicios / Agua / Luz';
    case 'otro':
      return 'Otros gastos';
    default:
      return capitalizeFirst(category) || 'Otros gastos';
  }
}

/**
 * Normaliza cada línea de "details" devuelta por DeepSeek para garantizar
 * uniformidad visual ("Categoría: adulto" -> "Categoría: Adulto").
 */
export function formatAiDetailLine(line: string): string {
  const trimmed = String(line || '').trim();
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx <= 0) return capitalizeFirst(trimmed);

  const label = capitalizeFirst(trimmed.slice(0, colonIdx));
  const rawVal = trimmed.slice(colonIdx + 1).trim();
  if (!rawVal) return `${label}:`;

  const lowerVal = rawVal.toLowerCase();
  const mapped: Record<string, string> = {
    nino: 'Niño',
    niño: 'Niño',
    adolescente: 'Adolescente',
    adulto: 'Adulto',
    derecho: 'Derecho',
    izquierdo: 'Izquierdo',
    zurdo: 'Izquierdo',
    ambidiestro: 'Ambidiestro',
    por_definir: 'Por definir',
    group: 'Grupal',
    grupal: 'Grupal',
    private: 'Personalizado (1 a 1)',
    privada: 'Personalizado (1 a 1)',
    personalizado: 'Personalizado (1 a 1)',
    both: 'Grupal + Personalizado',
    yape: 'Yape',
    plin: 'Plin',
    cash: 'Efectivo',
    efectivo: 'Efectivo',
    transfer: 'Transferencia',
    transferencia: 'Transferencia',
    privada_rutina: 'Privada',
    public: 'Pública',
    pública: 'Pública',
    cancha: 'Alquiler de cancha',
    material: 'Material deportivo',
    profesores: 'Pago a profesores',
    uniformes: 'Uniformes / Indumentaria',
    marketing: 'Marketing y publicidad',
    transporte: 'Transporte',
    servicios: 'Servicios / Agua / Luz',
    otro: 'Otros gastos',
  };

  if (mapped[lowerVal]) {
    // Si la etiqueta es "Visibilidad", mantener "Privada" en lugar de "Personalizado (1 a 1)"
    if (label.toLowerCase().includes('visibilidad') && (lowerVal === 'privada' || lowerVal === 'private')) {
      return `${label}: Privada`;
    }
    return `${label}: ${mapped[lowerVal]}`;
  }

  return `${label}: ${capitalizeFirst(rawVal)}`;
}

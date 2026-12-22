import { formatCurrencyPEN, getDayLabel } from './dates';

/**
 * Limpia un teléfono peruano para wa.me (agrega prefijo 51 si tiene 9 dígitos).
 */
export function normalizePeruPhone(raw: string | null | undefined): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 9 && digits.startsWith('9')) {
    return `51${digits}`;
  }
  return digits;
}

export function buildWhatsAppLink(phone: string | null | undefined, message: string): string {
  const normalized = normalizePeruPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function buildWelcomeWhatsAppUrl(params: {
  guardianPhone: string;
  guardianName: string;
  playerNames: string[];
  academyName: string;
  portalUrl: string;
  pin: string;
  paymentDayOfWeek?: number;
}): string {
  const namesText = params.playerNames.join(' y ');
  const payDay = params.paymentDayOfWeek ? `\n📅 Día de pago semanal: ${getDayLabel(params.paymentDayOfWeek)}` : '';
  const msg =
    `¡Hola ${params.guardianName}! Bienvenidos ${namesText} a *${params.academyName}* ⚽\n\n` +
    `Aquí podrás ver sus horarios, asistencias, estado de pagos y reportes de progreso cada quincena:\n` +
    `🔗 ${params.portalUrl}\n` +
    `🔑 PIN de acceso: *${params.pin}*${payDay}\n\n` +
    `¡Nos vemos en cancha! 🙌`;

  return buildWhatsAppLink(params.guardianPhone, msg);
}

export function buildPaymentReminderWhatsAppUrl(params: {
  guardianPhone: string;
  guardianName: string;
  playerName: string;
  periodLabel: string;
  amount: number;
  yapeNumber?: string | null;
  plinNumber?: string | null;
  holderName?: string | null;
}): string {
  const paymentLines: string[] = [];
  if (params.yapeNumber) paymentLines.push(`💜 Yape: ${params.yapeNumber}`);
  if (params.plinNumber && params.plinNumber !== params.yapeNumber) {
    paymentLines.push(`💙 Plin: ${params.plinNumber}`);
  } else if (params.plinNumber && params.yapeNumber === params.plinNumber) {
    paymentLines[0] = `📲 Yape / Plin: ${params.yapeNumber}`;
  }
  const holder = params.holderName ? ` (${params.holderName})` : '';
  const payBlock =
    paymentLines.length > 0 ? `\n\nPuedes cancelar por:\n${paymentLines.join('\n')}${holder}` : '';

  const msg =
    `Hola ${params.guardianName}, le escribo para recordarle amablemente el pago de *${params.playerName}*:\n` +
    `• Concepto: ${params.periodLabel}\n` +
    `• Monto: *${formatCurrencyPEN(params.amount)}*${payBlock}\n\n` +
    `Si ya realizó el pago, puede enviarme la captura por aquí. ¡Muchas gracias! 🙌`;

  return buildWhatsAppLink(params.guardianPhone, msg);
}

export function buildEvaluationWhatsAppUrl(params: {
  guardianPhone: string;
  guardianName: string;
  playerName: string;
  portalUrl: string;
  hasVideo?: boolean;
}): string {
  const videoTxt = params.hasVideo ? ' (incluye video del entrenamiento 🎥)' : '';
  const msg =
    `¡Hola ${params.guardianName}! Ya está listo el reporte de progreso quincenal de *${params.playerName}* 📊⚽${videoTxt}.\n\n` +
    `Míralo aquí:\n🔗 ${params.portalUrl}\n\n` +
    `¡Seguimos entrenando fuerte! 💪`;

  return buildWhatsAppLink(params.guardianPhone, msg);
}

export function buildParentReceiptWhatsAppUrl(params: {
  coachPhone: string | null | undefined;
  playerName: string;
  periodLabel?: string;
}): string {
  const period = params.periodLabel ? ` (${params.periodLabel})` : '';
  const msg = `Hola profe, le envío el comprobante de pago de *${params.playerName}*${period}. 🙌`;
  return buildWhatsAppLink(params.coachPhone, msg);
}

export function buildRegistrationFormWhatsAppUrl(params: {
  academyName: string;
  coachName: string;
  registrationUrl: string;
  phone?: string;
}): string {
  const msg =
    `¡Hola! ⚽ Para completar la inscripción en *${params.academyName}* (${params.coachName}), ` +
    `por favor llena este formulario rápido (toma 1 minuto):\n\n` +
    `📝 ${params.registrationUrl}\n\n` +
    `Al terminar recibirás tu acceso al portal familiar para ver horarios, pagos y reportes de progreso. ¡Nos vemos en cancha! 🙌`;

  return buildWhatsAppLink(params.phone, msg);
}

export function buildRegistrationDoneWhatsAppUrl(params: {
  coachPhone: string | null | undefined;
  guardianName: string;
  playerNames: string[];
}): string {
  const names = params.playerNames.join(' y ');
  const msg = `¡Hola profe! Acabo de completar el registro de *${names}* (${params.guardianName}) en el formulario de la academia ⚽🙌`;
  return buildWhatsAppLink(params.coachPhone, msg);
}

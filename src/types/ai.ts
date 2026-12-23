export type AiActionType =
  | 'register_payment'
  | 'create_expense'
  | 'create_player'
  | 'update_player'
  | 'record_evaluation'
  | 'record_attendance'
  | 'create_schedule'
  | 'create_routine';

export interface AiRegisterPaymentPayload {
  playerId: string;
  chargeId?: string | null;
  amount: number;
  method: 'yape' | 'plin' | 'cash' | 'transfer';
  notes?: string;
}

export interface AiCreateExpensePayload {
  title: string;
  category:
    | 'cancha'
    | 'material'
    | 'profesores'
    | 'uniformes'
    | 'marketing'
    | 'transporte'
    | 'servicios'
    | 'otro';
  amount: number;
  method: 'yape' | 'plin' | 'cash' | 'transfer';
  expenseDate?: string;
  notes?: string;
}

export interface AiCreatePlayerPayload {
  fullName: string;
  birthDate?: string | null;
  age?: number | null;
  category?: 'nino' | 'adolescente' | 'adulto';
  position?: string;
  dominantFoot?: 'derecho' | 'izquierdo' | 'ambidiestro' | 'por_definir';
  heightCm?: number | null;
  weightKg?: number | null;
  generalGoal?: string | null;
  modality?: 'group' | 'private' | 'both';
  billingCycle?: 'weekly' | 'biweekly' | 'monthly';
  weeklyAmount?: number;
  paymentDayOfWeek?: number;
  paymentDayOfMonth?: number;
  guardianName?: string;
  guardianPhone?: string;
  uniformSize?: string | null;
  requestUniform?: boolean;
}

export interface AiUpdatePlayerPayload {
  playerId: string;
  fullName?: string;
  category?: 'nino' | 'adolescente' | 'adulto';
  position?: string;
  dominantFoot?: 'derecho' | 'izquierdo' | 'ambidiestro' | 'por_definir';
  heightCm?: number | null;
  weightKg?: number | null;
  generalGoal?: string | null;
  uniformSize?: string;
  uniformStatus?: 'none' | 'pending' | 'paid' | 'delivered';
  modality?: 'group' | 'private' | 'both';
  billingCycle?: 'weekly' | 'biweekly' | 'monthly';
  weeklyAmount?: number;
  paymentDayOfWeek?: number;
  paymentDayOfMonth?: number;
}

export interface AiRecordEvaluationPayload {
  playerId: string;
  technique: number;
  physical: number;
  tactics: number;
  attitude: number;
  coachNote?: string;
  videoUrl?: string;
  videoTitle?: string;
}

export interface AiRecordAttendancePayload {
  scheduleId?: string | null;
  title: string;
  sessionDate?: string;
  modality?: 'group' | 'private';
  routineId?: string | null;
  focusTags?: string[];
  routineTag?: string;
  entries: {
    playerId: string;
    status: 'present' | 'absent' | 'excused';
    note?: string;
  }[];
}

export interface AiCreateSchedulePayload {
  title: string;
  modality: 'group' | 'private';
  dayOfWeek: number; // 1=Lunes .. 7=Domingo
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location?: string;
  playerIds?: string[];
}

export interface AiCreateRoutinePayload {
  title: string;
  category: 'tecnica' | 'fisico' | 'tactica' | 'arquero' | 'partido' | 'calentamiento' | 'otro';
  ageGroup?: string;
  durationMin?: number;
  description: string;
  videoUrl?: string;
  visibility?: 'private' | 'public';
  resultsNote?: string;
}

export interface AiProposedAction {
  type: AiActionType;
  summary: string;
  details: string[];
  payload:
    | AiRegisterPaymentPayload
    | AiCreateExpensePayload
    | AiCreatePlayerPayload
    | AiUpdatePlayerPayload
    | AiRecordEvaluationPayload
    | AiRecordAttendancePayload
    | AiCreateSchedulePayload
    | AiCreateRoutinePayload;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: AiProposedAction | null;
  actionStatus?: 'pending' | 'confirmed' | 'cancelled' | 'error';
  actionResult?: string;
}

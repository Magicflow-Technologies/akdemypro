export type AiActionType =
  | 'register_payment'
  | 'create_player'
  | 'record_evaluation'
  | 'record_attendance'
  | 'create_schedule';

export interface AiRegisterPaymentPayload {
  playerId: string;
  chargeId?: string | null;
  amount: number;
  method: 'yape' | 'plin' | 'cash' | 'transfer';
  notes?: string;
}

export interface AiCreatePlayerPayload {
  fullName: string;
  birthDate?: string | null;
  age?: number | null;
  category?: 'nino' | 'adolescente' | 'adulto';
  position?: string;
  dominantFoot?: 'derecho' | 'izquierdo' | 'ambidiestro' | 'por_definir';
  modality?: 'group' | 'private' | 'both';
  weeklyAmount?: number;
  paymentDayOfWeek?: number;
  guardianName?: string;
  guardianPhone?: string;
  uniformSize?: string | null;
  requestUniform?: boolean;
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

export interface AiProposedAction {
  type: AiActionType;
  summary: string;
  details: string[];
  payload:
    | AiRegisterPaymentPayload
    | AiCreatePlayerPayload
    | AiRecordEvaluationPayload
    | AiRecordAttendancePayload
    | AiCreateSchedulePayload;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: AiProposedAction | null;
  actionStatus?: 'pending' | 'confirmed' | 'cancelled' | 'error';
  actionResult?: string;
}

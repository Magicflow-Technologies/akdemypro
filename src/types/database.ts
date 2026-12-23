export type AcademySport = 'futbol' | 'voley';
export type PlayerCategory = 'nino' | 'adolescente' | 'adulto';
export type DominantFoot = 'derecho' | 'izquierdo' | 'ambidiestro' | 'por_definir';
export type UniformStatus = 'none' | 'pending' | 'paid' | 'delivered';
export type Modality = 'group' | 'private' | 'both';
export type BillingCycle = 'weekly' | 'biweekly' | 'monthly' | 'session_pack';
export type AttendanceStatus = 'present' | 'absent' | 'excused';
export type ChargeConcept = 'weekly_pack' | 'uniform' | 'other';
export type ChargeStatus = 'pending' | 'paid' | 'partial' | 'cancelled';
export type PaymentMethod = 'yape' | 'plin' | 'cash' | 'transfer';

export interface Academy {
  id: string;
  owner_id: string;
  name: string;
  coach_name: string;
  sport?: AcademySport;
  logo_url: string | null;
  whatsapp_phone: string | null;
  yape_number: string | null;
  plin_number: string | null;
  payment_holder_name: string | null;
  default_weekly_fee: number;
  default_monthly_fee?: number;
  default_uniform_fee: number;
  auto_monthly_reports?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Guardian {
  id: string;
  academy_id: string;
  full_name: string;
  whatsapp_phone: string;
  portal_token: string;
  portal_pin: string;
  notes: string | null;
  created_at: string;
}

export interface Player {
  id: string;
  academy_id: string;
  full_name: string;
  photo_url: string | null;
  birth_date: string | null;
  category: PlayerCategory;
  position: string;
  dominant_foot: DominantFoot;
  height_cm?: number | null;
  weight_kg?: number | null;
  general_goal?: string | null;
  uniform_size: string | null;
  uniform_status: UniformStatus;
  active: boolean;
  scouting_opt_in_coach: boolean;
  scouting_consent_guardian: boolean;
  is_public_showcase: boolean;
  created_at: string;
}

export interface Enrollment {
  id: string;
  academy_id: string;
  player_id: string;
  modality: Modality;
  billing_cycle: BillingCycle;
  amount: number;
  payment_day_of_week: number; // 1=Lunes .. 7=Domingo
  payment_day_of_month?: number; // 1..28 para planes mensuales
  start_date: string;
  status: 'active' | 'paused' | 'ended';
  created_at: string;
}

export interface TrainingSchedule {
  id: string;
  academy_id: string;
  title: string;
  modality: 'group' | 'private';
  day_of_week: number;
  start_time: string;
  end_time: string;
  location: string | null;
  active: boolean;
}

export interface SessionRecord {
  id: string;
  academy_id: string;
  schedule_id: string | null;
  session_date: string;
  title: string;
  modality: 'group' | 'private';
  notes: string | null;
  routine_tag: string | null;
  routine_id?: string | null;
  focus_tags?: string[];
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  academy_id: string;
  session_id: string;
  player_id: string;
  status: AttendanceStatus;
  note: string | null;
  created_at: string;
}

export interface PaymentCharge {
  id: string;
  academy_id: string;
  player_id: string;
  enrollment_id: string | null;
  concept: ChargeConcept;
  period_label: string;
  period_start: string | null;
  period_end: string | null;
  due_date: string;
  amount: number;
  status: ChargeStatus;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  academy_id: string;
  charge_id: string | null;
  player_id: string;
  guardian_id: string | null;
  amount: number;
  method: PaymentMethod;
  receipt_url: string | null;
  paid_at: string;
  notes: string | null;
}

export interface EvaluationRecord {
  id: string;
  academy_id: string;
  player_id: string;
  evaluated_at: string;
  technique: number;
  physical: number;
  tactics: number;
  attitude: number;
  coach_note: string | null;
  video_url: string | null;
  video_title: string | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  created_at: string;
}

export type RoutineCategory =
  | 'tecnica'
  | 'fisico'
  | 'tactica'
  | 'arquero'
  | 'partido'
  | 'calentamiento'
  | 'otro';

export type RoutineVisibility = 'private' | 'public';

export interface RoutineRecord {
  id: string;
  academy_id: string;
  title: string;
  category: RoutineCategory;
  age_group: string;
  duration_min: number;
  description: string;
  video_url: string | null;
  visibility: RoutineVisibility;
  applied_count: number;
  results_note: string | null;
  created_at: string;
}

export type ExpenseCategory =
  | 'cancha'
  | 'material'
  | 'profesores'
  | 'uniformes'
  | 'marketing'
  | 'transporte'
  | 'servicios'
  | 'otro';

export interface ExpenseRecord {
  id: string;
  academy_id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  method: PaymentMethod;
  expense_date: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export type ProjectionLevel = 'destacada' | 'crecimiento' | 'desarrollo' | 'refuerzo';

export interface PlayerMonthlyReport {
  id: string;
  academy_id: string;
  player_id: string;
  month_key: string;
  projection_level: ProjectionLevel;
  projection_title: string;
  parent_summary: string;
  strengths: string[];
  focus_areas: string[];
  coach_private_note: string | null;
  metrics_snapshot: Record<string, unknown> | null;
  generated_at: string;
  updated_at: string;
}

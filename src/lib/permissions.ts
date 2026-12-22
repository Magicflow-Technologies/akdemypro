export interface MemberPermissions {
  isOwner: boolean;
  full_control: boolean;
  view_revenue: boolean;
  view_fees: boolean;
  view_debts: boolean;
  register_payments: boolean;
  manage_attendance: boolean;
  manage_sports: boolean;
  use_ai_assistant: boolean;
}

export const OWNER_PERMISSIONS: MemberPermissions = {
  isOwner: true,
  full_control: true,
  view_revenue: true,
  view_fees: true,
  view_debts: true,
  register_payments: true,
  manage_attendance: true,
  manage_sports: true,
  use_ai_assistant: true,
};

export const DEFAULT_COACH_PERMISSIONS: Omit<MemberPermissions, 'isOwner'> = {
  full_control: false,
  view_revenue: false,
  view_fees: false,
  view_debts: false,
  register_payments: false,
  manage_attendance: true,
  manage_sports: true,
  use_ai_assistant: true,
};

export function normalizePermissions(
  raw: Partial<MemberPermissions> | null | undefined,
  isOwner = false
): MemberPermissions {
  if (isOwner || raw?.full_control) {
    return {
      isOwner,
      full_control: true,
      view_revenue: true,
      view_fees: true,
      view_debts: true,
      register_payments: true,
      manage_attendance: true,
      manage_sports: true,
      use_ai_assistant: true,
    };
  }
  return {
    isOwner: false,
    full_control: false,
    view_revenue: Boolean(raw?.view_revenue),
    view_fees: Boolean(raw?.view_fees),
    view_debts: Boolean(raw?.view_debts),
    register_payments: Boolean(raw?.register_payments),
    manage_attendance: raw?.manage_attendance !== false,
    manage_sports: raw?.manage_sports !== false,
    use_ai_assistant: raw?.use_ai_assistant !== false,
  };
}

export function canAccessPaymentsTab(p: MemberPermissions): boolean {
  return p.full_control || p.view_revenue || p.view_debts || p.register_payments;
}

export function canManageTeam(p: MemberPermissions): boolean {
  return p.isOwner || p.full_control;
}

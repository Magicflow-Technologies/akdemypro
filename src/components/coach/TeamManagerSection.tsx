'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Users,
  Plus,
  X,
  Loader2,
  Shield,
  MessageCircle,
  CheckCircle2,
  Trash2,
  Sliders,
} from 'lucide-react';
import { getAppBaseUrl } from '@/lib/supabase/config';
import { buildWhatsAppLink } from '@/lib/whatsapp';

interface TeamMemberRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  member_role: 'owner' | 'staff';
  full_control: boolean;
  view_revenue: boolean;
  view_fees: boolean;
  view_debts: boolean;
  register_payments: boolean;
  manage_attendance: boolean;
  manage_sports: boolean;
  use_ai_assistant: boolean;
  active: boolean;
}

type PermissionKey =
  | 'full_control'
  | 'view_revenue'
  | 'view_fees'
  | 'view_debts'
  | 'register_payments'
  | 'manage_attendance'
  | 'manage_sports'
  | 'use_ai_assistant';

const PERMISSION_ITEMS: { key: PermissionKey; label: string; desc: string }[] = [
  {
    key: 'full_control',
    label: 'Control total',
    desc: 'Activa todo, edita datos de academia/Yape y gestiona profesores.',
  },
  {
    key: 'view_revenue',
    label: 'Ver ingresos, gastos y finanzas',
    desc: 'Ver caja cobrada, registrar gastos/salidas, métricas de utilidad y Asesor Financiero IA.',
  },
  {
    key: 'view_fees',
    label: 'Ver tarifas',
    desc: 'Ver y editar el monto del pack semanal y precio de uniformes.',
  },
  {
    key: 'view_debts',
    label: 'Ver deudas de alumnos',
    desc: 'Ver alertas de pagos atrasados, badges de deuda y recordar por WhatsApp.',
  },
  {
    key: 'register_payments',
    label: 'Registrar cobros',
    desc: 'Marcar pagos en Yape/Plin/Efectivo y subir capturas de comprobante.',
  },
  {
    key: 'manage_attendance',
    label: 'Ver y tomar asistencias',
    desc: 'Tomar lista diaria en cancha y ver historial de asistencias.',
  },
  {
    key: 'manage_sports',
    label: 'Funcionalidades futbolísticas',
    desc: 'Jugadores, horarios, evaluaciones de rendimiento (stats) y rutinas.',
  },
  {
    key: 'use_ai_assistant',
    label: 'Usar Asistente IA por voz',
    desc: 'Acceso al chat flotante (la IA respeta los permisos anteriores).',
  },
];

type PermState = Record<PermissionKey, boolean>;

const SPORT_ONLY_PRESET: PermState = {
  full_control: false,
  view_revenue: false,
  view_fees: false,
  view_debts: false,
  register_payments: false,
  manage_attendance: true,
  manage_sports: true,
  use_ai_assistant: true,
};

const FINANCE_PRESET: PermState = {
  full_control: false,
  view_revenue: true,
  view_fees: true,
  view_debts: true,
  register_payments: true,
  manage_attendance: true,
  manage_sports: true,
  use_ai_assistant: true,
};

const FULL_PRESET: PermState = {
  full_control: true,
  view_revenue: true,
  view_fees: true,
  view_debts: true,
  register_payments: true,
  manage_attendance: true,
  manage_sports: true,
  use_ai_assistant: true,
};

export function TeamManagerSection({ academyName }: { academyName: string }) {
  const [members, setMembers] = useState<TeamMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);

  // Modal agregar profesor
  const [showAdd, setShowAdd] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [perms, setPerms] = useState<PermState>(SPORT_ONLY_PRESET);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    name: string;
    email: string;
    password: string;
  } | null>(null);

  // Modal editar permisos
  const [editingMember, setEditingMember] = useState<TeamMemberRow | null>(null);
  const [editPerms, setEditPerms] = useState<PermState>(SPORT_ONLY_PRESET);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/coach/team');
      const data = await res.json();
      if (res.ok) {
        setMembers(data.members || []);
        setNeedsMigration(Boolean(data.needsMigration));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  function togglePerm(
    key: PermissionKey,
    current: PermState,
    setter: (next: PermState) => void
  ) {
    if (key === 'full_control') {
      setter(current.full_control ? SPORT_ONLY_PRESET : FULL_PRESET);
      return;
    }
    setter({ ...current, full_control: false, [key]: !current[key] });
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const res = await fetch('/api/coach/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          ...perms,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo agregar al profesor');

      setCreatedCredentials({
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setFullName('');
      setEmail('');
      setPassword('');
      setPerms(SPORT_ONLY_PRESET);
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error agregando profesor');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEditPerms(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMember) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/coach/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: editingMember.id,
          ...editPerms,
        }),
      });
      if (res.ok) {
        setEditingMember(null);
        await loadMembers();
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteMember(id: string) {
    await fetch(`/api/coach/team?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await loadMembers();
  }

  function openEditModal(m: TeamMemberRow) {
    setEditingMember(m);
    setEditPerms({
      full_control: m.full_control,
      view_revenue: m.view_revenue,
      view_fees: m.view_fees,
      view_debts: m.view_debts,
      register_payments: m.register_payments,
      manage_attendance: m.manage_attendance,
      manage_sports: m.manage_sports,
      use_ai_assistant: m.use_ai_assistant,
    });
  }

  function renderBadges(m: TeamMemberRow) {
    if (m.member_role === 'owner') {
      return (
        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-900 text-emerald-400">
          Dueño · Control total
        </span>
      );
    }
    if (m.full_control) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">
          Control total
        </span>
      );
    }
    const badges: string[] = [];
    if (m.manage_sports) badges.push('Fútbol');
    if (m.manage_attendance) badges.push('Asistencia');
    if (m.view_revenue) badges.push('Ingresos');
    if (m.view_fees) badges.push('Tarifas');
    if (m.view_debts) badges.push('Deudas');
    if (m.register_payments) badges.push('Cobros');
    if (m.use_ai_assistant) badges.push('IA');

    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {badges.map((b) => (
          <span
            key={b}
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              ['Ingresos', 'Tarifas', 'Deudas', 'Cobros'].includes(b)
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {b}
          </span>
        ))}
      </div>
    );
  }

  return (
    <section className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Equipo de Profesores</h2>
            <p className="text-xs text-slate-500">
              Agrega profesores y controla exactamente quién ve el dinero.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreatedCredentials(null);
            setError(null);
            setPerms(SPORT_ONLY_PRESET);
            setShowAdd(true);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
        >
          <Plus className="w-4 h-4" />
          Profesor
        </button>
      </div>

      {needsMigration ? (
        <div className="p-4 text-xs text-amber-800 bg-amber-50">
          Ejecuta <code>supabase/migrations/007_academy_members_permissions.sql</code> en tu Supabase para habilitar múltiples profesores.
        </div>
      ) : loading ? (
        <div className="p-5 flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando equipo...
        </div>
      ) : members.length === 0 ? (
        <div className="p-5 text-xs text-slate-500">
          Aún no tienes profesores adicionales. Toca <strong>+ Profesor</strong> para dar acceso a tu cuerpo técnico.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {members.map((m) => (
            <div
              key={m.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{m.full_name}</p>
                <p className="text-xs text-slate-500 truncate">{m.email}</p>
                {renderBadges(m)}
              </div>

              {m.member_role !== 'owner' && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(m)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    Permisos
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMember(m.id)}
                    title="Quitar acceso"
                    className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* MODAL + AGREGAR PROFESOR */}
      {showAdd && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
              <div>
                <h3 className="text-base font-bold text-slate-900">Agregar Profesor al Equipo</h3>
                <p className="text-xs text-slate-500">Accederá a {academyName} con los permisos que elijas</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdCredentials ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-lg font-bold text-slate-900">
                    ¡{createdCredentials.name} agregado!
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Ya puede iniciar sesión en AKdemypro con su usuario/correo y clave.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-left text-xs space-y-1">
                  <p>
                    <strong>Enlace:</strong> {getAppBaseUrl()}/login
                  </p>
                  <p>
                    <strong>Usuario / Correo:</strong> {createdCredentials.email}
                  </p>
                  <p>
                    <strong>Contraseña:</strong> {createdCredentials.password}
                  </p>
                </div>
                <a
                  href={buildWhatsAppLink(
                    '',
                    `¡Hola ${createdCredentials.name}! Ya tienes acceso a *${academyName}* en *AKdemypro* ⚽:\n\n🔗 ${getAppBaseUrl()}/login\n👤 Usuario/Correo: ${createdCredentials.email}\n🔑 Contraseña: ${createdCredentials.password}\n\n¡Nos vemos en cancha! 🙌`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar acceso por WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="w-full py-3 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs"
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <form onSubmit={handleAddMember} className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">Nombre del profesor *</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ej. Prof. Diego Ramos"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Correo o Usuario *</label>
                    <input
                      type="text"
                      required
                      autoCapitalize="none"
                      autoCorrect="off"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="profe.diego o correo@academia.pe"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Contraseña inicial *</label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                {/* Presets rápidos */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" /> Permisos de acceso
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPerms(SPORT_ONLY_PRESET)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold"
                    >
                      Solo deportivo (sin dinero)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPerms(FINANCE_PRESET)}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold"
                    >
                      Con finanzas / cobros
                    </button>
                    <button
                      type="button"
                      onClick={() => setPerms(FULL_PRESET)}
                      className="px-2.5 py-1 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-bold"
                    >
                      Control total
                    </button>
                  </div>

                  <div className="space-y-2 pt-1">
                    {PERMISSION_ITEMS.map((item) => (
                      <label
                        key={item.key}
                        className="flex items-start gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:border-emerald-300"
                      >
                        <input
                          type="checkbox"
                          checked={perms[item.key]}
                          onChange={() => togglePerm(item.key, perms, setPerms)}
                          className="w-4 h-4 mt-0.5 accent-emerald-600 rounded shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900">{item.label}</p>
                          <p className="text-[11px] text-slate-500">{item.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {error && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Crear acceso de profesor'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL EDITAR PERMISOS DE PROFESOR EXISTENTE */}
      {editingMember && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Permisos de {editingMember.full_name}
                </h3>
                <p className="text-xs text-slate-500">{editingMember.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditPerms} className="p-5 space-y-3">
              {PERMISSION_ITEMS.map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:border-emerald-300"
                >
                  <input
                    type="checkbox"
                    checked={editPerms[item.key]}
                    onChange={() => togglePerm(item.key, editPerms, setEditPerms)}
                    className="w-4 h-4 mt-0.5 accent-emerald-600 rounded shrink-0"
                  />
                  <div>
                    <p className="text-xs font-bold text-slate-900">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                </label>
              ))}

              <button
                type="submit"
                disabled={savingEdit}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 mt-2"
              >
                {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar permisos'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

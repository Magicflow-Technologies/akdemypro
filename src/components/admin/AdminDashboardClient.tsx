'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Link2,
  Plus,
  Copy,
  Check,
  MessageCircle,
  Trash2,
  Loader2,
  Users,
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { formatFullDate } from '@/lib/dates';
import { getAppBaseUrl } from '@/lib/supabase/config';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export interface AdminInviteRow {
  id: string;
  token: string;
  label: string;
  trial_days: number;
  plan_status: string;
  used_at: string | null;
  used_by_email: string | null;
  expires_at: string;
  created_at: string;
}

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  active: boolean;
  plan_status: 'trial' | 'pro' | 'founder' | 'suspended';
  trial_ends_at: string | null;
  created_at: string;
  academy_id: string | null;
  academy_name: string | null;
  whatsapp_phone: string | null;
  player_count: number;
  member_role: 'owner' | 'staff' | null;
}

interface AdminDashboardClientProps {
  adminName: string;
  invites: AdminInviteRow[];
  users: AdminUserRow[];
  totalActivePlayers: number;
}

export function AdminDashboardClient({
  adminName,
  invites,
  users,
  totalActivePlayers,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [label, setLabel] = useState('');
  const [trialDays, setTrialDays] = useState('30');
  const [planStatus, setPlanStatus] = useState<'trial' | 'pro' | 'founder'>('trial');
  const [linkValidDays, setLinkValidDays] = useState('7');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [expandedAcademies, setExpandedAcademies] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const nowMs = Date.now();
  const baseUrl = getAppBaseUrl();

  const availableInvites = invites.filter(
    (i) => !i.used_at && new Date(i.expires_at).getTime() > nowMs
  );
  const topLevelUsers = users.filter((u) => u.member_role !== 'staff');
  const coachUsers = topLevelUsers.filter((u) => u.role !== 'admin');
  const staffUsers = users.filter((u) => u.member_role === 'staff');

  const staffByAcademyId = new Map<string, AdminUserRow[]>();
  const orphanStaff: AdminUserRow[] = [];
  const ownerAcademyIds = new Set(topLevelUsers.map((u) => u.academy_id).filter(Boolean));
  for (const st of staffUsers) {
    if (st.academy_id && ownerAcademyIds.has(st.academy_id)) {
      const list = staffByAcademyId.get(st.academy_id) || [];
      list.push(st);
      staffByAcademyId.set(st.academy_id, list);
    } else {
      orphanStaff.push(st);
    }
  }

  function toggleAcademyTeam(academyId: string) {
    setExpandedAcademies((prev) => ({ ...prev, [academyId]: !prev[academyId] }));
  }

  const activeTrials = coachUsers.filter(
    (u) =>
      u.plan_status === 'trial' &&
      u.trial_ends_at &&
      new Date(u.trial_ends_at).getTime() > nowMs
  );

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label.trim() || 'Nuevo entrenador',
          trialDays: Number(trialDays) || 30,
          planStatus,
          linkValidDays: Number(linkValidDays) || 7,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error creando enlace');
      setLabel('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando enlace');
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteInvite(id: string) {
    await fetch(`/api/admin/invites?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    router.refresh();
  }

  async function handleUpdateUser(
    userId: string,
    payload: { addDays?: number; planStatus?: 'trial' | 'pro' | 'founder' | 'suspended' }
  ) {
    setBusyUserId(userId);
    await fetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    setBusyUserId(null);
    router.refresh();
  }

  function copyLink(token: string, id: string) {
    const url = `${baseUrl}/invitacion/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function daysLeft(iso: string | null): number | null {
    if (!iso) return null;
    return Math.ceil((new Date(iso).getTime() - nowMs) / (1000 * 60 * 60 * 24));
  }

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <header className="bg-slate-900 text-white px-4 py-4 border-b border-slate-800">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="AKdemypro"
              className="w-10 h-10 rounded-xl border border-white/15"
            />
            <div>
              <p className="text-sm font-extrabold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Panel Admin · AKdemypro
              </p>
              <p className="text-xs text-slate-400">Administrador: {adminName}</p>
            </div>
          </div>
          <Link
            href="/hoy"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver a mi panel
          </Link>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Academias / Dueños</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {coachUsers.length}
              {staffUsers.length > 0 && (
                <span className="text-xs font-bold text-slate-400 ml-1.5">
                  +{staffUsers.length} prof.
                </span>
              )}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">En prueba activa</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{activeTrials.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Links disponibles</p>
            <p className="text-2xl font-extrabold text-sky-600 mt-1">{availableInvites.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Total jugadores</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalActivePlayers}
            </p>
          </div>
        </div>

        {/* SECCIÓN 1: GENERAR LINK DE INVITACIÓN DE UN SOLO USO */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Crear enlace de invitación (Un solo uso)
              </h2>
              <p className="text-xs text-slate-500">
                Envía este link por WhatsApp al entrenador para que cree su usuario y contraseña.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateInvite} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">
                  Nombre / Referencia del entrenador *
                </label>
                <input
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Ej. Prof. Juan — Academia Los Olivos"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Días de prueba</label>
                <input
                  type="number"
                  min="1"
                  max="3650"
                  required
                  value={trialDays}
                  onChange={(e) => setTrialDays(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Plan inicial</label>
                <select
                  value={planStatus}
                  onChange={(e) => setPlanStatus(e.target.value as 'trial' | 'pro' | 'founder')}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="trial">Prueba gratis</option>
                  <option value="pro">Plan Pro</option>
                  <option value="founder">Fundador (sin límite)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="text-xs text-slate-500 flex items-center gap-2">
                El enlace caduca si no se usa en:
                <select
                  value={linkValidDays}
                  onChange={(e) => setLinkValidDays(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold"
                >
                  <option value="2">2 días</option>
                  <option value="7">7 días</option>
                  <option value="15">15 días</option>
                </select>
              </label>

              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {creating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Generar enlace de 1 solo uso
                  </>
                )}
              </button>
            </div>

            {error && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5">
                {error}
              </p>
            )}
          </form>

          {/* Lista de links generados */}
          {invites.length > 0 && (
            <div className="border-t border-slate-100 divide-y divide-slate-100">
              {invites.map((inv) => {
                const used = Boolean(inv.used_at);
                const expired = !used && new Date(inv.expires_at).getTime() < nowMs;
                const inviteUrl = `${baseUrl}/invitacion/${inv.token}`;
                const waUrl = buildWhatsAppLink(
                  '',
                  `¡Hola! Aquí tienes tu enlace exclusivo de *un solo uso* para crear tu cuenta en *AKdemypro* con *${inv.trial_days} días de prueba gratis* ⚽:\n\n🔗 ${inviteUrl}\n\nAl entrar podrás crear tu correo y contraseña y configurar tu academia en 1 minuto. 🙌`
                );

                return (
                  <div
                    key={inv.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900">{inv.label}</p>
                        {used ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            Usado ({inv.used_by_email || formatFullDate(inv.used_at)})
                          </span>
                        ) : expired ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                            Expirado
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Disponible · {inv.trial_days} días
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                        {inviteUrl}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!used && !expired && (
                        <>
                          <button
                            type="button"
                            onClick={() => copyLink(inv.token, inv.id)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                          >
                            {copiedId === inv.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedId === inv.id ? 'Copiado' : 'Copiar'}
                          </button>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteInvite(inv.id)}
                        title="Eliminar enlace"
                        className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* SECCIÓN 2: CONTROL DE ENTRENADORES Y PRUEBAS DE 30 DÍAS */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Control de Entrenadores y Pruebas (30 días)
              </h2>
              <p className="text-xs text-slate-500">
                Extiende días de prueba, renueva suscripciones mensuales o suspende cuentas.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {[...topLevelUsers, ...orphanStaff].map((u) => {
              const isStaff = u.member_role === 'staff';
              const teamMembers = u.academy_id ? staffByAcademyId.get(u.academy_id) || [] : [];
              const isExpanded = u.academy_id ? Boolean(expandedAcademies[u.academy_id]) : false;
              const left = daysLeft(u.trial_ends_at);
              const isExpired =
                u.role !== 'admin' &&
                !isStaff &&
                u.plan_status !== 'founder' &&
                left !== null &&
                left <= 0;

              return (
                <div key={u.id}>
                  <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900">{u.full_name}</p>
                        {u.role === 'admin' && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-900 text-emerald-400">
                            ADMIN
                          </span>
                        )}
                        {isStaff && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                            Profesor · {u.academy_name || 'Equipo'}
                          </span>
                        )}
                        {!isStaff && u.plan_status === 'founder' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">
                            Fundador
                          </span>
                        )}
                        {!isStaff && u.plan_status === 'pro' && !isExpired && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Pro · {left !== null ? `${left}d` : 'Activo'}
                          </span>
                        )}
                        {!isStaff && u.plan_status === 'trial' && !isExpired && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                            Prueba · quedan {left ?? 0}d
                          </span>
                        )}
                        {isExpired && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                            Vencido ({Math.abs(left || 0)}d)
                          </span>
                        )}
                        {u.plan_status === 'suspended' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                            Suspendido
                          </span>
                        )}
                        {teamMembers.length > 0 && u.academy_id && (
                          <button
                            type="button"
                            onClick={() => toggleAcademyTeam(u.academy_id!)}
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border transition ${
                              isExpanded
                                ? 'bg-sky-600 text-white border-sky-600'
                                : 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                            }`}
                          >
                            <Users className="w-3 h-3" />
                            {teamMembers.length}{' '}
                            {teamMembers.length === 1 ? 'profesor' : 'profesores'}
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {u.email}
                        {isStaff ? (
                          <>
                            {' '}
                            · Profesor contratado en{' '}
                            <strong className="text-slate-700">{u.academy_name}</strong>
                          </>
                        ) : (
                          <>
                            {u.academy_name ? ` · ${u.academy_name}` : ' · Sin academia aún'} ·{' '}
                            <strong>{u.player_count} alumnos</strong>
                            {u.trial_ends_at && u.plan_status !== 'founder' && u.role !== 'admin'
                              ? ` · Vence: ${formatFullDate(u.trial_ends_at)}`
                              : ''}
                          </>
                        )}
                      </p>
                    </div>

                    {u.role !== 'admin' && isStaff && (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600">
                          Hereda plan del dueño
                        </span>
                        <button
                          type="button"
                          disabled={busyUserId === u.id}
                          onClick={() =>
                            handleUpdateUser(u.id, {
                              planStatus: u.plan_status === 'suspended' ? 'founder' : 'suspended',
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            u.plan_status === 'suspended'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-white text-slate-500 border-slate-200 hover:text-red-600 hover:border-red-200'
                          }`}
                        >
                          {u.plan_status === 'suspended' ? 'Reactivar' : 'Suspender'}
                        </button>
                      </div>
                    )}

                    {u.role !== 'admin' && !isStaff && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyUserId === u.id}
                          onClick={() => handleUpdateUser(u.id, { addDays: 30 })}
                          className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          +30 días
                        </button>
                        <button
                          type="button"
                          disabled={busyUserId === u.id}
                          onClick={() => handleUpdateUser(u.id, { addDays: 7 })}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                        >
                          +7d
                        </button>
                        <select
                          disabled={busyUserId === u.id}
                          value={u.plan_status}
                          onChange={(e) =>
                            handleUpdateUser(u.id, {
                              planStatus: e.target.value as
                                | 'trial'
                                | 'pro'
                                | 'founder'
                                | 'suspended',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
                        >
                          <option value="trial">Prueba</option>
                          <option value="pro">Pro</option>
                          <option value="founder">Fundador</option>
                          <option value="suspended">Suspendido</option>
                        </select>
                        {u.plan_status === 'suspended' ? (
                          <CheckCircle2 className="w-4 h-4 text-slate-300 hidden" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-300 hidden" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Profesores desplegables pertenecientes a esta academia */}
                  {isExpanded && teamMembers.length > 0 && (
                    <div className="bg-slate-50/90 border-t border-slate-100 px-5 sm:pl-10 py-3 space-y-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Equipo de profesores de {u.academy_name} ({teamMembers.length})
                      </p>
                      <div className="space-y-2">
                        {teamMembers.map((st) => (
                          <div
                            key={st.id}
                            className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-xs font-bold text-slate-900">{st.full_name}</p>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                                  Profesor contratado
                                </span>
                                {st.plan_status === 'suspended' && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                                    Suspendido
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">{st.email}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600">
                                Hereda plan del dueño
                              </span>
                              <button
                                type="button"
                                disabled={busyUserId === st.id}
                                onClick={() =>
                                  handleUpdateUser(st.id, {
                                    planStatus:
                                      st.plan_status === 'suspended' ? 'founder' : 'suspended',
                                  })
                                }
                                className={`px-3 py-1 rounded-xl text-xs font-bold border transition ${
                                  st.plan_status === 'suspended'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-white text-slate-500 border-slate-200 hover:text-red-600 hover:border-red-200'
                                }`}
                              >
                                {st.plan_status === 'suspended' ? 'Reactivar' : 'Suspender'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}

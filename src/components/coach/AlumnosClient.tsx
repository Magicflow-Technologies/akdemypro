'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Plus,
  X,
  Loader2,
  CheckCircle2,
  MessageCircle,
  Users,
  ChevronRight,
  Shirt,
  Send,
  Sparkles,
} from 'lucide-react';
import { ShareRegistrationModal } from '@/components/coach/ShareRegistrationModal';
import {
  DAYS_OF_WEEK,
  calculateAge,
  formatCurrencyPEN,
  formatTimeShort,
  getDayLabel,
} from '@/lib/dates';
import { getAppBaseUrl } from '@/lib/supabase/config';
import { buildWelcomeWhatsAppUrl } from '@/lib/whatsapp';
import {
  formatBillingCycleShort,
  formatCategoryLabel,
  formatPositionLabel,
  PLAYER_GOAL_PRESETS,
} from '@/lib/format';
import type {
  Academy,
  BillingCycle,
  Modality,
  PlayerCategory,
  UniformStatus,
  DominantFoot,
} from '@/types/database';
import type { MemberPermissions } from '@/lib/permissions';

export interface EnrichedPlayer {
  id: string;
  full_name: string;
  birth_date: string | null;
  category: PlayerCategory;
  position: string;
  general_goal?: string | null;
  uniform_status: UniformStatus;
  modality: Modality;
  billing_cycle?: BillingCycle;
  weekly_amount: number;
  payment_day_of_week: number;
  payment_day_of_month?: number;
  overdue_amount: number;
  guardian: {
    id: string;
    full_name: string;
    whatsapp_phone: string;
    portal_token: string;
    portal_pin: string;
  } | null;
}

export interface GuardianOption {
  id: string;
  full_name: string;
  whatsapp_phone: string;
  portal_token: string;
  portal_pin: string;
  childrenNames: string[];
}

export interface ScheduleOption {
  id: string;
  title: string;
  day_of_week: number;
  start_time: string;
  modality: 'group' | 'private';
}

interface AlumnosClientProps {
  academy: Academy;
  permissions: MemberPermissions;
  players: EnrichedPlayer[];
  guardians: GuardianOption[];
  schedules: ScheduleOption[];
  autoOpenNew: boolean;
}

type FilterChip = 'all' | 'nino' | 'adolescente' | 'private' | 'debt';

export function AlumnosClient({
  academy,
  permissions,
  players,
  guardians,
  schedules,
  autoOpenNew,
}: AlumnosClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterChip>('all');
  const [showNewModal, setShowNewModal] = useState(autoOpenNew);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showBulkReportsModal, setShowBulkReportsModal] = useState(false);
  const [bulkMonthKey, setBulkMonthKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkResult, setBulkResult] = useState<{
    updatedCount: number;
    skippedCount: number;
    errors: string[];
  } | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);

  async function handleRunBulkReports(onlyMissing: boolean) {
    setBulkRunning(true);
    setBulkError(null);
    setBulkResult(null);
    try {
      const res = await fetch('/api/coach/monthly-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          all: true,
          onlyMissing,
          monthKey: bulkMonthKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error actualizando informes');
      setBulkResult({
        updatedCount: data.updatedCount || 0,
        skippedCount: data.skippedCount || 0,
        errors: Array.isArray(data.errors) ? data.errors : [],
      });
      router.refresh();
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Error generando informes');
    } finally {
      setBulkRunning(false);
    }
  }

  // Estado formulario Nuevo Alumno
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [category, setCategory] = useState<PlayerCategory>('adolescente');
  const [position, setPosition] = useState('Por definir');
  const [dominantFoot, setDominantFoot] = useState<DominantFoot>('por_definir');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [generalGoal, setGeneralGoal] = useState('');
  const [uniformSize, setUniformSize] = useState('');
  const [requestUniform, setRequestUniform] = useState(false);

  const [guardianMode, setGuardianMode] = useState<'new' | 'existing'>(
    guardians.length > 0 ? 'new' : 'new'
  );
  const [existingGuardianId, setExistingGuardianId] = useState(guardians[0]?.id || '');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianPin, setGuardianPin] = useState('');

  const [modality, setModality] = useState<Modality>('group');
  const [billingCycle, setBillingCycle] = useState<'weekly' | 'biweekly' | 'monthly'>('weekly');
  const [weeklyAmount, setWeeklyAmount] = useState(String(academy.default_weekly_fee || 50));
  const [paymentDay, setPaymentDay] = useState<number>(1);
  const [paymentDayOfMonth, setPaymentDayOfMonth] = useState<number>(1);
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<string[]>([]);

  function handleCycleChange(next: 'weekly' | 'biweekly' | 'monthly') {
    setBillingCycle(next);
    if (next === 'monthly') {
      setWeeklyAmount(String(academy.default_monthly_fee || 180));
    } else if (next === 'biweekly') {
      setWeeklyAmount(String((academy.default_weekly_fee || 50) * 2));
    } else {
      setWeeklyAmount(String(academy.default_weekly_fee || 50));
    }
  }

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdWelcome, setCreatedWelcome] = useState<{
    playerName: string;
    whatsappUrl: string;
    pin: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter((p) => {
      if (q) {
        const hitName = p.full_name.toLowerCase().includes(q);
        const hitGuardian = p.guardian?.full_name.toLowerCase().includes(q);
        if (!hitName && !hitGuardian) return false;
      }
      if (filter === 'nino') return p.category === 'nino';
      if (filter === 'adolescente') return p.category === 'adolescente';
      if (filter === 'private') return p.modality === 'private' || p.modality === 'both';
      if (filter === 'debt') return p.overdue_amount > 0;
      return true;
    });
  }, [players, search, filter]);

  function resetForm() {
    setFullName('');
    setBirthDate('');
    setCategory('adolescente');
    setPosition('Por definir');
    setDominantFoot('por_definir');
    setHeightCm('');
    setWeightKg('');
    setGeneralGoal('');
    setUniformSize('');
    setRequestUniform(false);
    setGuardianMode('new');
    setGuardianName('');
    setGuardianPhone('');
    setGuardianPin('');
    setModality('group');
    setBillingCycle('weekly');
    setWeeklyAmount(String(academy.default_weekly_fee || 50));
    setPaymentDay(1);
    setPaymentDayOfMonth(1);
    setSelectedScheduleIds([]);
    setError(null);
    setCreatedWelcome(null);
  }

  function toggleSchedule(id: string) {
    setSelectedScheduleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCreatePlayer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const res = await fetch('/api/coach/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          birthDate,
          category,
          position,
          dominantFoot,
          heightCm,
          weightKg,
          generalGoal,
          uniformSize,
          requestUniform,
          guardianMode,
          existingGuardianId,
          guardianName,
          guardianPhone,
          guardianPin,
          modality,
          billingCycle,
          weeklyAmount,
          paymentDay,
          paymentDayOfMonth,
          selectedScheduleIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al registrar alumno');

      const finalGuardian = data.guardian as {
        id: string;
        full_name: string;
        whatsapp_phone: string;
        portal_token: string;
        portal_pin: string;
      };
      const existingG = guardians.find((g) => g.id === finalGuardian.id);
      const portalUrl = `${getAppBaseUrl()}/portal/${finalGuardian.portal_token}`;
      const allChildren = [...(existingG?.childrenNames || []), data.player.full_name];
      const waUrl = buildWelcomeWhatsAppUrl({
        guardianPhone: finalGuardian.whatsapp_phone,
        guardianName: finalGuardian.full_name,
        playerNames: allChildren,
        academyName: academy.name,
        portalUrl,
        pin: finalGuardian.portal_pin,
        paymentDayOfWeek: paymentDay,
      });

      setCreatedWelcome({
        playerName: data.player.full_name,
        whatsappUrl: waUrl,
        pin: finalGuardian.portal_pin,
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar alumno');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Alumnos</h1>
          <p className="text-xs text-slate-500">
            {players.length} alumno(s) activo(s) · {guardians.length} familia(s)
          </p>
        </div>
        {permissions.manage_sports && (
        <div className="flex flex-wrap items-center gap-2">
          {players.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setBulkResult(null);
                setBulkError(null);
                setShowBulkReportsModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Informes IA del mes</span>
              <span className="sm:hidden">Informes IA</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-xs transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Enviar formulario de registro</span>
            <span className="sm:hidden">Registro</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowNewModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Nuevo Alumno
          </button>
        </div>
        )}
      </div>

      {/* Buscador y Chips */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar alumno o padre/madre..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {(
            [
              { key: 'all', label: `Todos (${players.length})` },
              { key: 'nino', label: 'Niños' },
              { key: 'adolescente', label: 'Adolescentes' },
              { key: 'private', label: 'Personalizados' },
              ...(permissions.view_debts ? [{ key: 'debt' as const, label: 'Con deuda' }] : []),
            ] as { key: FilterChip; label: string }[]
          ).map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                filter === chip.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de alumnos */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-2">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-700 text-sm">No se encontraron alumnos</p>
          <p className="text-xs text-slate-400">
            Registra a tu primer alumno con el botón superior o ajusta los filtros.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((p) => {
            const age = calculateAge(p.birth_date);
            return (
              <Link
                key={p.id}
                href={`/alumnos/${p.id}`}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 hover:border-emerald-300 hover:shadow-xs transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 font-extrabold text-sm flex items-center justify-center shrink-0">
                    {p.full_name
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-bold text-sm text-slate-900 truncate">{p.full_name}</p>
                      {permissions.view_debts && p.overdue_amount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                          Debe {formatCurrencyPEN(p.overdue_amount)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {age ? `${age} años · ` : ''}
                      {formatCategoryLabel(p.category)} · {formatPositionLabel(p.position)}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {p.modality === 'private'
                        ? 'Personalizado (1 a 1)'
                        : p.modality === 'both'
                        ? 'Grupal + 1 a 1'
                        : 'Grupal'}
                      {permissions.view_fees
                        ? ` · ${formatCurrencyPEN(p.weekly_amount)}${formatBillingCycleShort(p.billing_cycle)} (${
                            p.billing_cycle === 'monthly'
                              ? `Día ${p.payment_day_of_month || 1}`
                              : p.billing_cycle === 'biweekly'
                                ? '1 y 16'
                                : getDayLabel(p.payment_day_of_week, true)
                          })`
                        : ''}
                      {p.guardian ? ` · Fam. ${p.guardian.full_name}` : ''}
                    </p>
                    {p.general_goal && (
                      <p className="text-[11px] font-semibold text-emerald-700 truncate mt-0.5">
                        🎯 {p.general_goal}
                      </p>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>
            );
          })}
        </div>
      )}

      {/* MODAL + NUEVO ALUMNO (Inscripción en 1 pantalla) */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-slate-100 flex items-center justify-between z-10">
              <div>
                <h2 className="text-base font-bold text-slate-900">Inscribir Nuevo Alumno</h2>
                <p className="text-xs text-slate-500">Jugador + Familia + Pack semanal</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdWelcome ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    ¡{createdWelcome.playerName} inscrito!
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">
                    PIN familiar del portal: <strong className="text-slate-900">{createdWelcome.pin}</strong>
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 pt-2">
                  <a
                    href={createdWelcome.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar bienvenida y acceso por WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setShowNewModal(false);
                    }}
                    className="w-full py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreatePlayer} className="p-5 space-y-5">
                {/* 1. Datos Jugador */}
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    1. Datos del Jugador
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-700">Nombre completo *</label>
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ej. Mateo Rojas"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Categoría</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as PlayerCategory)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="nino">Niño</option>
                        <option value="adolescente">Adolescente</option>
                        <option value="adulto">Adulto</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Fecha nacimiento</label>
                      <input
                        type="date"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Posición habitual <span className="text-slate-400 font-normal">(opcional)</span>
                      </label>
                      <select
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="Por definir">Por definir</option>
                        <option value="General">General / Polifuncional</option>
                        <option value="Arquero">Arquero</option>
                        <option value="Defensa">Defensa</option>
                        <option value="Mediocampista">Mediocampista</option>
                        <option value="Extremo">Extremo</option>
                        <option value="Delantero">Delantero</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Pierna hábil <span className="text-slate-400 font-normal">(opcional)</span>
                      </label>
                      <select
                        value={dominantFoot}
                        onChange={(e) => setDominantFoot(e.target.value as DominantFoot)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="por_definir">Por definir</option>
                        <option value="derecho">Derecho</option>
                        <option value="izquierdo">Izquierdo</option>
                        <option value="ambidiestro">Ambidiestro</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Estatura cm <span className="text-emerald-600 font-normal">(recomendado)</span>
                      </label>
                      <input
                        type="number"
                        min="60"
                        max="230"
                        step="0.5"
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        placeholder="Ej. 155"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Peso kg <span className="text-emerald-600 font-normal">(recomendado)</span>
                      </label>
                      <input
                        type="number"
                        min="15"
                        max="150"
                        step="0.5"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        placeholder="Ej. 48"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Objetivo general <span className="text-emerald-600 font-normal">(ayuda a personalizar el análisis IA)</span>
                      </label>
                      <input
                        value={generalGoal}
                        onChange={(e) => setGeneralGoal(e.target.value)}
                        placeholder="Ej. Mantenerme en forma, Copa Perú, pruebas en club..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                      />
                      <div className="flex flex-wrap gap-1">
                        {PLAYER_GOAL_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setGeneralGoal(preset)}
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition ${
                              generalGoal === preset
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Familia / Tutor */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      2. Padre / Madre o Tutor
                    </p>
                    {guardians.length > 0 && (
                      <div className="flex bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setGuardianMode('new')}
                          className={`px-2.5 py-1 rounded-md ${
                            guardianMode === 'new' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                          }`}
                        >
                          Nueva familia
                        </button>
                        <button
                          type="button"
                          onClick={() => setGuardianMode('existing')}
                          className={`px-2.5 py-1 rounded-md ${
                            guardianMode === 'existing' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                          }`}
                        >
                          Familia existente
                        </button>
                      </div>
                    )}
                  </div>

                  {guardianMode === 'existing' && guardians.length > 0 ? (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Asociar a familia existente
                      </label>
                      <select
                        value={existingGuardianId}
                        onChange={(e) => setExistingGuardianId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {guardians.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.full_name} ({g.whatsapp_phone})
                            {g.childrenNames.length > 0 ? ` — Hijos: ${g.childrenNames.join(', ')}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">Nombre del tutor *</label>
                        <input
                          required={guardianMode === 'new'}
                          value={guardianName}
                          onChange={(e) => setGuardianName(e.target.value)}
                          placeholder="Ej. Sra. Carla Rojas"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">WhatsApp *</label>
                        <input
                          required={guardianMode === 'new'}
                          value={guardianPhone}
                          onChange={(e) => setGuardianPhone(e.target.value)}
                          placeholder="Ej. 987654321"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-700">
                          PIN del Portal (4 dígitos — opcional, si lo dejas vacío usa los últimos 4 del celular)
                        </label>
                        <input
                          maxLength={4}
                          value={guardianPin}
                          onChange={(e) => setGuardianPin(e.target.value.replace(/\D/g, ''))}
                          placeholder="Ej. 4321"
                          className="w-36 px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Plan de Pago y Uniforme */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    3. Plan de Pago y Uniforme
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Modalidad</label>
                      <select
                        value={modality}
                        onChange={(e) => setModality(e.target.value as Modality)}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="group">Grupal</option>
                        <option value="private">Personalizado (1 a 1)</option>
                        <option value="both">Grupal + 1 a 1</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">Frecuencia de pago</label>
                      <select
                        value={billingCycle}
                        onChange={(e) =>
                          handleCycleChange(e.target.value as 'weekly' | 'biweekly' | 'monthly')
                        }
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white font-semibold"
                      >
                        <option value="weekly">Semanal</option>
                        <option value="biweekly">Quincenal (1 y 16)</option>
                        <option value="monthly">Mensual</option>
                      </select>
                    </div>
                    {permissions.view_fees && (
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">
                          {billingCycle === 'monthly'
                            ? 'Mensualidad (S/)'
                            : billingCycle === 'biweekly'
                              ? 'Tarifa quincenal (S/)'
                              : 'Tarifa semanal (S/)'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          value={weeklyAmount}
                          onChange={(e) => setWeeklyAmount(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        {billingCycle === 'monthly'
                          ? 'Día de pago (del mes)'
                          : billingCycle === 'biweekly'
                            ? 'Fechas de corte'
                            : 'Día de pago (semana)'}
                      </label>
                      {billingCycle === 'monthly' ? (
                        <select
                          value={paymentDayOfMonth}
                          onChange={(e) => setPaymentDayOfMonth(Number(e.target.value))}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                        >
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((dayNum) => (
                            <option key={dayNum} value={dayNum}>
                              Día {dayNum} de cada mes
                            </option>
                          ))}
                        </select>
                      ) : billingCycle === 'biweekly' ? (
                        <div className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          Día 1 y Día 16 de cada mes
                        </div>
                      ) : (
                        <select
                          value={paymentDay}
                          onChange={(e) => setPaymentDay(Number(e.target.value))}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                        >
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d.value} value={d.value}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={requestUniform}
                        onChange={(e) => setRequestUniform(e.target.checked)}
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      <Shirt className="w-4 h-4 text-emerald-600" />
                      Registrar cobro de uniforme ({formatCurrencyPEN(academy.default_uniform_fee)})
                    </label>
                    <input
                      value={uniformSize}
                      onChange={(e) => setUniformSize(e.target.value)}
                      placeholder="Talla (ej. 12, S, M)"
                      className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  </div>

                  {schedules.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        Asignar a horarios (opcional)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {schedules.map((s) => {
                          const checked = selectedScheduleIds.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => toggleSchedule(s.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                                checked
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              {getDayLabel(s.day_of_week, true)} {formatTimeShort(s.start_time)} · {s.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Guardar Alumno
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
      {showShareModal && (
        <ShareRegistrationModal academy={academy} onClose={() => setShowShareModal(false)} />
      )}

      {showBulkReportsModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Informes Mensuales IA</h2>
                  <p className="text-[11px] text-slate-500">
                    Actualiza la proyección en el Portal de Padres
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkReportsModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                DeepSeek analizará la edad, asistencia, rutinas trabajadas y stats de tus{' '}
                <strong>{players.length} alumno(s) activo(s)</strong> para publicar su resumen mensual y proyección deportiva.
              </p>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Mes del informe</label>
                <input
                  type="month"
                  value={bulkMonthKey}
                  onChange={(e) => setBulkMonthKey(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>

              {bulkError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {bulkError}
                </div>
              )}

              {bulkResult && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ¡Proceso completado!
                  </p>
                  <p>
                    Actualizados: <strong>{bulkResult.updatedCount}</strong>
                    {bulkResult.skippedCount > 0
                      ? ` · Ya existían: ${bulkResult.skippedCount}`
                      : ''}
                  </p>
                  {bulkResult.errors.length > 0 && (
                    <p className="text-rose-700 pt-1">
                      Errores ({bulkResult.errors.length}): {bulkResult.errors[0]}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={bulkRunning}
                  onClick={() => handleRunBulkReports(false)}
                  className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  {bulkRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generando informes con IA...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Actualizar todos ({players.length} alumnos)
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={bulkRunning}
                  onClick={() => handleRunBulkReports(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 font-bold text-xs"
                >
                  Generar solo los que faltan este mes
                </button>
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                Tip: también puedes activar la generación automática mensual en{' '}
                <strong>Mi Academia</strong>.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

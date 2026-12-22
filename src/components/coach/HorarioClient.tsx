'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Plus,
  X,
  Trash2,
  Loader2,
  CheckCircle2,
  CalendarDays,
  Settings,
  Sparkles,
  LogOut,
  Users,
} from 'lucide-react';
import { DAYS_OF_WEEK, formatTimeShort } from '@/lib/dates';
import { InstallAppButton } from '@/components/pwa/InstallAppButton';
import { triggerAkdemyTour } from '@/components/coach/OnboardingTour';
import type { Academy } from '@/types/database';

interface ScheduleWithPlayers {
  id: string;
  title: string;
  modality: 'group' | 'private';
  day_of_week: number;
  start_time: string;
  end_time: string;
  location: string | null;
  playerIds: string[];
}

interface HorarioClientProps {
  academy: Academy;
  schedules: ScheduleWithPlayers[];
  players: { id: string; full_name: string; category: string }[];
}

export function HorarioClient({ academy, schedules, players }: HorarioClientProps) {
  const router = useRouter();
  const [section, setSection] = useState<'horario' | 'academia'>('horario');

  // Modal nuevo horario
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [modality, setModality] = useState<'group' | 'private'>('group');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('17:30');
  const [location, setLocation] = useState('');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Form perfil academia
  const [academyName, setAcademyName] = useState(academy.name);
  const [coachName, setCoachName] = useState(academy.coach_name);
  const [whatsapp, setWhatsapp] = useState(academy.whatsapp_phone || '');
  const [yape, setYape] = useState(academy.yape_number || '');
  const [plin, setPlin] = useState(academy.plin_number || '');
  const [holder, setHolder] = useState(academy.payment_holder_name || '');
  const [weeklyFee, setWeeklyFee] = useState(String(academy.default_weekly_fee || 50));
  const [uniformFee, setUniformFee] = useState(String(academy.default_uniform_fee || 80));
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // Demo seeder
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);

  function togglePlayer(id: string) {
    setSelectedPlayerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setSavingSchedule(true);

    await fetch('/api/coach/schedules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim(),
        modality,
        dayOfWeek,
        startTime,
        endTime,
        location: location.trim() || null,
        playerIds: selectedPlayerIds,
      }),
    });

    setSavingSchedule(false);
    setShowNew(false);
    setTitle('');
    setLocation('');
    setSelectedPlayerIds([]);
    router.refresh();
  }

  async function handleDeleteSchedule(id: string) {
    await fetch(`/api/coach/schedules?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    router.refresh();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSaved(false);

    await fetch('/api/coach/academy', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: academyName.trim(),
        coach_name: coachName.trim(),
        whatsapp_phone: whatsapp.trim() || null,
        yape_number: yape.trim() || null,
        plin_number: plin.trim() || null,
        payment_holder_name: holder.trim() || null,
        default_weekly_fee: Number(weeklyFee) || 50,
        default_uniform_fee: Number(uniformFee) || 80,
      }),
    });

    setSavingProfile(false);
    setProfileSaved(true);
    router.refresh();
  }

  async function handleSeedDemo() {
    setSeeding(true);
    setSeedMsg(null);
    try {
      const res = await fetch('/api/seed-demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al cargar datos');
      setSeedMsg(data.message || '¡Datos de prueba cargados!');
      router.refresh();
    } catch (err) {
      setSeedMsg(err instanceof Error ? err.message : 'Error al cargar demo');
    } finally {
      setSeeding(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Horario y Academia</h1>
          <p className="text-xs text-slate-500">Agenda semanal fija y datos de Yape/Plin</p>
        </div>
        {section === 'horario' && (
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            Horario
          </button>
        )}
      </div>

      {/* Selector de sección */}
      <div className="grid grid-cols-2 bg-white p-1 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setSection('horario')}
          className={`py-2.5 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition ${
            section === 'horario' ? 'bg-slate-900 text-white' : 'text-slate-500'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          Horario Semanal
        </button>
        <button
          type="button"
          onClick={() => setSection('academia')}
          className={`py-2.5 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition ${
            section === 'academia' ? 'bg-slate-900 text-white' : 'text-slate-500'
          }`}
        >
          <Settings className="w-4 h-4" />
          Mi Academia / Yape
        </button>
      </div>

      {/* HORARIO SEMANAL */}
      {section === 'horario' && (
        <div className="space-y-3">
          {DAYS_OF_WEEK.map((day) => {
            const daySchedules = schedules.filter((s) => s.day_of_week === day.value);
            return (
              <div
                key={day.value}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    {day.label}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {daySchedules.length === 0 ? 'Libre' : `${daySchedules.length} bloque(s)`}
                  </span>
                </div>
                {daySchedules.length > 0 && (
                  <div className="divide-y divide-slate-100">
                    {daySchedules.map((s) => (
                      <div
                        key={s.id}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg">
                              {formatTimeShort(s.start_time)} – {formatTimeShort(s.end_time)}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400 uppercase">
                              {s.modality === 'private' ? '1 a 1' : 'Grupal'}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-slate-900 mt-1">{s.title}</p>
                          <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3" /> {s.playerIds.length} alumnos
                            </span>
                            {s.location && <span>· {s.location}</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            href={`/asistencia?scheduleId=${s.id}`}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-bold text-slate-700"
                          >
                            Lista
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteSchedule(s.id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Eliminar horario"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* PERFIL ACADEMIA Y DEMO */}
      {section === 'academia' && (
        <div className="space-y-4">
          <InstallAppButton />

          <div className="bg-white rounded-3xl border border-slate-200 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Guía interactiva (Tour)</p>
              <p className="text-xs text-slate-500">
                Repasa cómo usar cada pestaña y el Asistente IA por voz.
              </p>
            </div>
            <button
              type="button"
              onClick={triggerAkdemyTour}
              className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0"
            >
              Ver guía
            </button>
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900">Datos de tu Academia</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Nombre Academia</label>
                <input
                  required
                  value={academyName}
                  onChange={(e) => setAcademyName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Nombre Entrenador</label>
                <input
                  required
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">WhatsApp del Profe</label>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="999888777"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Titular Yape / Plin</label>
                <input
                  value={holder}
                  onChange={(e) => setHolder(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Número Yape</label>
                <input
                  value={yape}
                  onChange={(e) => setYape(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Número Plin</label>
                <input
                  value={plin}
                  onChange={(e) => setPlin(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Pack semanal base (S/)</label>
                <input
                  type="number"
                  value={weeklyFee}
                  onChange={(e) => setWeeklyFee(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Precio uniforme (S/)</label>
                <input
                  type="number"
                  value={uniformFee}
                  onChange={(e) => setUniformFee(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
            </div>

            {profileSaved && (
              <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Cambios guardados correctamente.
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar cambios'}
            </button>
          </form>

          {/* Datos piloto de ejemplo */}
          <div className="bg-violet-50 border border-violet-200 rounded-3xl p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-violet-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-violet-600" />
              Cargar datos piloto de ejemplo
            </h3>
            <p className="text-xs text-violet-800/80">
              Crea un escenario realista basado en tu entrevista (gemelos, hermanos en distintas categorías, horarios, cobros atrasados y 2 evaluaciones quincenales) para probar el portal de padres de inmediato.
            </p>
            {seedMsg && (
              <p className="text-xs font-bold text-violet-900 bg-white px-3 py-2 rounded-xl border border-violet-200">
                {seedMsg}
              </p>
            )}
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDemo}
              className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Cargar alumnos de prueba'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-3 rounded-2xl bg-white border border-slate-200 text-red-600 font-bold text-sm inline-flex items-center justify-center gap-2 lg:hidden"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      )}

      {/* MODAL + NUEVO HORARIO */}
      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Nuevo Bloque Horario</h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSchedule} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nombre del grupo / clase *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Grupo Adolescentes o Personalizado Mateo"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Día</label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Modalidad</label>
                  <select
                    value={modality}
                    onChange={(e) => setModality(e.target.value as 'group' | 'private')}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="group">Grupal</option>
                    <option value="private">Personalizado (1 a 1)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Hora inicio</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Hora fin</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Cancha / Ubicación (opcional)</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ej. Cancha Sintética Los Olivos #2"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              {players.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Alumnos en este horario ({selectedPlayerIds.length})
                  </label>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 rounded-2xl bg-slate-50 border border-slate-200">
                    {players.map((p) => {
                      const active = selectedPlayerIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePlayer(p.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {p.full_name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={savingSchedule}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {savingSchedule ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar Horario'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

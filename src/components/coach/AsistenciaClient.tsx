'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Check,
  X,
  Clock,
  Save,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  Tag,
  Plus,
  BookOpen,
} from 'lucide-react';
import { formatFullDate, formatTimeShort, getDayLabel } from '@/lib/dates';
import { formatCategoryLabel } from '@/lib/format';
import { getSportConfig } from '@/lib/sport-config';
import type { AcademySport, AttendanceStatus } from '@/types/database';

interface SimplePlayer {
  id: string;
  full_name: string;
  category: string;
}

interface SimpleSchedule {
  id: string;
  title: string;
  modality: 'group' | 'private';
  day_of_week: number;
  start_time: string;
  end_time: string;
  playerIds: string[];
}

interface SimpleSession {
  id: string;
  schedule_id: string | null;
  session_date: string;
  title: string;
  modality: 'group' | 'private';
  notes: string | null;
  routine_tag: string | null;
  routine_id?: string | null;
  focus_tags?: string[];
  attendance: { player_id: string; status: AttendanceStatus; note: string | null }[];
}

interface SimpleRoutine {
  id: string;
  title: string;
  category: string;
  age_group: string;
}

interface AsistenciaClientProps {
  academyId: string;
  sport?: AcademySport;
  todayISO: string;
  initialScheduleId: string | null;
  initialSessionId: string | null;
  players: SimplePlayer[];
  schedules: SimpleSchedule[];
  recentSessions: SimpleSession[];
  routines: SimpleRoutine[];
}

const ROUTINE_CAT_TO_TAG: Record<string, string> = {
  tecnica: 'Técnica',
  fisico: 'Físico',
  tactica: 'Táctica',
  arquero: 'Arquero',
  partido: 'Partido',
  calentamiento: 'Calentamiento',
};

export function AsistenciaClient({
  academyId,
  sport,
  todayISO,
  initialScheduleId,
  initialSessionId,
  players,
  schedules,
  recentSessions,
  routines,
}: AsistenciaClientProps) {
  const router = useRouter();
  const sportCfg = getSportConfig(sport);

  const initialSession = initialSessionId
    ? recentSessions.find((s) => s.id === initialSessionId) || null
    : initialScheduleId
    ? recentSessions.find(
        (s) => s.schedule_id === initialScheduleId && s.session_date === todayISO
      ) || null
    : null;

  const initialSchedule = initialScheduleId
    ? schedules.find((s) => s.id === initialScheduleId) || null
    : initialSession?.schedule_id
    ? schedules.find((s) => s.id === initialSession.schedule_id) || null
    : null;

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(initialSchedule?.id || '');
  const [sessionId, setSessionId] = useState<string | null>(initialSession?.id || null);
  const [title, setTitle] = useState(
    initialSession?.title || initialSchedule?.title || 'Entrenamiento General'
  );
  const [modality, setModality] = useState<'group' | 'private'>(
    initialSession?.modality || initialSchedule?.modality || 'group'
  );
  const [sessionDate, setSessionDate] = useState(initialSession?.session_date || todayISO);
  const [routineTag, setRoutineTag] = useState(initialSession?.routine_tag || '');
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>(
    initialSession?.routine_id || ''
  );
  const [focusTags, setFocusTags] = useState<string[]>(initialSession?.focus_tags || []);

  function toggleFocusTag(tag: string) {
    setFocusTags((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  }

  function handleSelectRoutine(rId: string) {
    setSelectedRoutineId(rId);
    const found = routines.find((r) => r.id === rId);
    if (found) {
      if (!routineTag.trim()) setRoutineTag(found.title);
      const mappedTag = ROUTINE_CAT_TO_TAG[found.category];
      if (mappedTag) {
        setFocusTags((prev) => (prev.includes(mappedTag) ? prev : [...prev, mappedTag]));
      }
    }
  }

  // Construir mapa inicial de estados
  const initialMap = useMemo(() => {
    const map: Record<string, { status: AttendanceStatus; note: string }> = {};
    if (initialSession && initialSession.attendance.length > 0) {
      for (const a of initialSession.attendance) {
        map[a.player_id] = { status: a.status, note: a.note || '' };
      }
    } else if (initialSchedule && initialSchedule.playerIds.length > 0) {
      for (const pid of initialSchedule.playerIds) {
        map[pid] = { status: 'present', note: '' };
      }
    } else {
      for (const p of players) {
        map[p.id] = { status: 'present', note: '' };
      }
    }
    return map;
  }, [initialSession, initialSchedule, players]);

  const [rosterIds, setRosterIds] = useState<string[]>(Object.keys(initialMap));
  const [records, setRecords] =
    useState<Record<string, { status: AttendanceStatus; note: string }>>(initialMap);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleSelectSchedule(schId: string) {
    setSelectedScheduleId(schId);
    setSavedMsg(null);
    const sch = schedules.find((s) => s.id === schId);
    if (!sch) return;

    const existing = recentSessions.find(
      (s) => s.schedule_id === schId && s.session_date === sessionDate
    );
    if (existing) {
      setSessionId(existing.id);
      setTitle(existing.title);
      setModality(existing.modality);
      setRoutineTag(existing.routine_tag || '');
      setSelectedRoutineId(existing.routine_id || '');
      setFocusTags(existing.focus_tags || []);
      const next: Record<string, { status: AttendanceStatus; note: string }> = {};
      for (const a of existing.attendance) {
        next[a.player_id] = { status: a.status, note: a.note || '' };
      }
      setRosterIds(Object.keys(next));
      setRecords(next);
    } else {
      setSessionId(null);
      setTitle(sch.title);
      setModality(sch.modality);
      const ids = sch.playerIds.length > 0 ? sch.playerIds : players.map((p) => p.id);
      const next: Record<string, { status: AttendanceStatus; note: string }> = {};
      for (const pid of ids) {
        next[pid] = { status: 'present', note: '' };
      }
      setRosterIds(ids);
      setRecords(next);
    }
  }

  function setPlayerStatus(playerId: string, status: AttendanceStatus) {
    setRecords((prev) => ({
      ...prev,
      [playerId]: { status, note: prev[playerId]?.note || '' },
    }));
  }

  function setPlayerNote(playerId: string, note: string) {
    setRecords((prev) => ({
      ...prev,
      [playerId]: { status: prev[playerId]?.status || 'present', note },
    }));
  }

  function addExtraPlayer(playerId: string) {
    if (!playerId || rosterIds.includes(playerId)) return;
    setRosterIds((prev) => [...prev, playerId]);
    setRecords((prev) => ({ ...prev, [playerId]: { status: 'present', note: '' } }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const res = await fetch('/api/coach/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          scheduleId: selectedScheduleId || null,
          sessionDate,
          title: title.trim() || 'Entrenamiento',
          modality,
          routineId: selectedRoutineId || null,
          focusTags,
          routineTag: routineTag.trim() || null,
          items: rosterIds.map((pid) => ({
            playerId: pid,
            status: records[pid]?.status || 'present',
            note: records[pid]?.note?.trim() || '',
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo guardar la asistencia');
      if (data.sessionId) setSessionId(data.sessionId);

      setSavedMsg('¡Asistencia guardada correctamente!');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la asistencia');
    } finally {
      setSaving(false);
    }
  }

  const rosterPlayers = rosterIds
    .map((id) => players.find((p) => p.id === id))
    .filter(Boolean) as SimplePlayer[];

  const unassignedPlayers = players.filter((p) => !rosterIds.includes(p.id));
  const presentCount = rosterIds.filter((id) => records[id]?.status === 'present').length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link
            href="/hoy"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Tomar Asistencia</h1>
            <p className="text-xs text-slate-500">Marca rápido en 15 segundos desde la cancha</p>
          </div>
        </div>
        <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold">
          {presentCount}/{rosterPlayers.length} presentes
        </span>
      </div>

      {/* Selector de sesión / bloque horario */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {schedules.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Horario programado</label>
              <select
                value={selectedScheduleId}
                onChange={(e) => handleSelectSchedule(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">Sesión libre / personalizada</option>
                {schedules.map((s) => (
                  <option key={s.id} value={s.id}>
                    {getDayLabel(s.day_of_week, true)} {formatTimeShort(s.start_time)} · {s.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">Nombre de sesión</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">Fecha</label>
            <input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        {/* Qué se trabajó hoy: etiquetas rápidas + rutina guardada */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-emerald-600" />
              ¿Qué trabajaron hoy?
            </span>
            <span className="text-[11px] text-slate-400">
              Se suma al resumen mensual de cada presente
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {sportCfg.focusTags.map((tag) => {
              const active = focusTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleFocusTag(tag)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {routines.length > 0 && (
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
                <select
                  value={selectedRoutineId}
                  onChange={(e) => handleSelectRoutine(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  <option value="">Elegir rutina de mi biblioteca (opcional)</option>
                  {routines.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.age_group})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              value={routineTag}
              onChange={(e) => setRoutineTag(e.target.value)}
              placeholder={sportCfg.attendanceDetailPlaceholder}
              className={`w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs ${
                routines.length === 0 ? 'sm:col-span-2' : ''
              }`}
            />
          </div>
        </div>
      </div>

      {/* Lista de asistencia táctil */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        {rosterPlayers.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No hay alumnos en esta lista todavía. Agrega alumnos abajo o registra alumnos primero.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {rosterPlayers.map((player) => {
              const st = records[player.id]?.status || 'present';
              const note = records[player.id]?.note || '';

              return (
                <div key={player.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 truncate">
                        {player.full_name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatCategoryLabel(player.category)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPlayerStatus(player.id, 'present')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 transition ${
                          st === 'present'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Asistió
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlayerStatus(player.id, 'absent')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 transition ${
                          st === 'absent'
                            ? 'bg-red-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        Faltó
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlayerStatus(player.id, 'excused')}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1 transition ${
                          st === 'excused'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                        title="Justificado"
                      >
                        <Clock className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {st !== 'present' && (
                    <input
                      value={note}
                      onChange={(e) => setPlayerNote(player.id, e.target.value)}
                      placeholder="Nota opcional (ej. molestia en tobillo, avisó por viaje)"
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {unassignedPlayers.length > 0 && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
            <Plus className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              defaultValue=""
              onChange={(e) => {
                addExtraPlayer(e.target.value);
                e.target.value = '';
              }}
              className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">+ Agregar otro alumno a esta sesión...</option>
              {unassignedPlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error}
        </div>
      )}

      {savedMsg && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {savedMsg}
        </div>
      )}

      <button
        type="button"
        disabled={saving || rosterPlayers.length === 0}
        onClick={handleSave}
        className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition"
      >
        {saving ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>
            <Save className="w-4 h-4" />
            Guardar asistencia ({presentCount} presentes)
          </>
        )}
      </button>

      {/* Historial reciente de sesiones */}
      {recentSessions.length > 0 && (
        <section className="space-y-2.5 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Últimas sesiones registradas
          </h2>
          <div className="space-y-2">
            {recentSessions.slice(0, 5).map((s) => {
              const pres = s.attendance.filter((a) => a.status === 'present').length;
              return (
                <Link
                  key={s.id}
                  href={`/asistencia?sessionId=${s.id}`}
                  className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between hover:border-emerald-300 transition"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{s.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatFullDate(s.session_date)}
                      {s.routine_tag ? ` · ${s.routine_tag}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                    {pres}/{s.attendance.length}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

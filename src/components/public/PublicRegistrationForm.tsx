'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Trophy,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  MessageCircle,
  ExternalLink,
  Shirt,
  UserPlus,
} from 'lucide-react';
import { formatCurrencyPEN } from '@/lib/dates';
import { PLAYER_GOAL_PRESETS } from '@/lib/format';
import { buildRegistrationDoneWhatsAppUrl } from '@/lib/whatsapp';

interface PlayerDraft {
  fullName: string;
  birthDate: string;
  position: string;
  dominantFoot: '' | 'derecho' | 'izquierdo' | 'ambidiestro';
  heightCm: string;
  weightKg: string;
  generalGoal: string;
  modality: 'group' | 'private' | 'both';
  uniformSize: string;
  requestUniform: boolean;
}

interface PublicRegistrationFormProps {
  academy: {
    id: string;
    name: string;
    coach_name: string;
    whatsapp_phone: string | null;
    default_weekly_fee: number;
    default_uniform_fee: number;
  };
}

function createEmptyPlayer(): PlayerDraft {
  return {
    fullName: '',
    birthDate: '',
    position: '',
    dominantFoot: '',
    heightCm: '',
    weightKg: '',
    generalGoal: '',
    modality: 'group',
    uniformSize: '',
    requestUniform: false,
  };
}

export function PublicRegistrationForm({ academy }: PublicRegistrationFormProps) {
  const [isSelfPlayer, setIsSelfPlayer] = useState(false);
  const [guardianName, setGuardianName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [players, setPlayers] = useState<PlayerDraft[]>([createEmptyPlayer()]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    playerNames: string[];
    guardianName: string;
    portalToken: string;
    portalPin: string;
  } | null>(null);

  function updatePlayer(idx: number, patch: Partial<PlayerDraft>) {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  }

  function addSibling() {
    setPlayers((prev) => [...prev, createEmptyPlayer()]);
  }

  function removePlayer(idx: number) {
    setPlayers((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/public/register/${academy.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isSelfPlayer,
          guardianName: guardianName.trim(),
          whatsappPhone: whatsappPhone.trim(),
          players: players.map((p) => ({
            fullName: p.fullName.trim(),
            birthDate: p.birthDate || undefined,
            position: p.position || undefined,
            dominantFoot: p.dominantFoot || 'por_definir',
            heightCm: p.heightCm.trim() || undefined,
            weightKg: p.weightKg.trim() || undefined,
            generalGoal: p.generalGoal.trim() || undefined,
            modality: p.modality,
            uniformSize: p.uniformSize.trim() || undefined,
            requestUniform: p.requestUniform,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo completar el registro');

      setResult({
        playerNames: data.playerNames,
        guardianName: data.guardianName,
        portalToken: data.portalToken,
        portalPin: data.portalPin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar el formulario');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    const portalPath = `/portal/${result.portalToken}`;
    const notifyCoachUrl = academy.whatsapp_phone
      ? buildRegistrationDoneWhatsAppUrl({
          coachPhone: academy.whatsapp_phone,
          guardianName: result.guardianName,
          playerNames: result.playerNames,
        })
      : null;

    return (
      <main className="min-h-screen bg-gradient-to-b from-emerald-900 via-emerald-950 to-slate-950 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-slate-900">¡Inscripción completada!</h1>
            <p className="text-sm text-slate-600">
              <strong>{result.playerNames.join(' y ')}</strong> ya fue dado de alta en{' '}
              <strong>{academy.name}</strong>.
            </p>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Tu acceso al Portal Familiar
            </p>
            <p className="text-xs text-slate-600">
              Guarda tu PIN de 4 dígitos para revisar horarios, asistencias, pagos y reportes de progreso:
            </p>
            <p className="text-3xl font-extrabold tracking-[0.35em] text-emerald-800 pt-1">
              {result.portalPin}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            {notifyCoachUrl && (
              <a
                href={notifyCoachUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Avisar al profe por WhatsApp
              </a>
            )}
            <Link
              href={portalPath}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <ExternalLink className="w-4 h-4" />
              Abrir mi Portal Familiar
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      {/* Cabecera */}
      <header className="bg-gradient-to-br from-emerald-800 to-emerald-950 text-white px-4 pt-8 pb-16">
        <div className="max-w-lg mx-auto text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30">
            <Trophy className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{academy.name}</h1>
          <p className="text-xs text-emerald-200">
            Formulario de Inscripción · {academy.coach_name}
          </p>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 -mt-9">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl border border-slate-200 shadow-xl p-5 sm:p-7 space-y-6"
        >
          {/* Switch Padre vs Jugador Propio */}
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setIsSelfPlayer(false)}
              className={`py-2.5 text-xs font-bold rounded-xl transition ${
                !isSelfPlayer ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Inscribo a mi hijo(a)
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSelfPlayer(true);
                setPlayers((prev) => [prev[0] || createEmptyPlayer()]);
              }}
              className={`py-2.5 text-xs font-bold rounded-xl transition ${
                isSelfPlayer ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Me inscribo yo mismo
            </button>
          </div>

          {/* 1. Datos de contacto / Padre */}
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              {isSelfPlayer ? '1. Tu WhatsApp de contacto' : '1. Datos del Padre / Madre o Tutor'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!isSelfPlayer && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Nombre del padre/madre *
                  </label>
                  <input
                    required
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Ej. Sra. Carla Rojas"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              )}
              <div className={`space-y-1 ${isSelfPlayer ? 'sm:col-span-2' : ''}`}>
                <label className="text-xs font-semibold text-slate-700">
                  WhatsApp (9 dígitos) *
                </label>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="Ej. 987654321"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
                <p className="text-[11px] text-slate-400">
                  Los últimos 4 dígitos serán tu PIN para entrar al portal familiar.
                </p>
              </div>
            </div>
          </div>

          {/* 2. Datos del Jugador(es) */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                2. Datos del Jugador {players.length > 1 ? `(${players.length})` : ''}
              </p>
              {!isSelfPlayer && (
                <button
                  type="button"
                  onClick={addSibling}
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-xl transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              )}
            </div>

            {players.map((pl, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-slate-50/80 border border-slate-200 p-4 space-y-3"
              >
                {players.length > 1 && (
                  <div className="flex items-center justify-between pb-1 border-b border-slate-200/70">
                    <span className="text-xs font-extrabold text-slate-700">
                      Jugador #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePlayer(idx)}
                      className="text-xs text-red-600 inline-flex items-center gap-1 font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Quitar
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Nombre completo del jugador *
                    </label>
                    <input
                      required
                      value={pl.fullName}
                      onChange={(e) => updatePlayer(idx, { fullName: e.target.value })}
                      placeholder="Ej. Mateo Rojas"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Fecha de nacimiento *
                    </label>
                    <input
                      required
                      type="date"
                      value={pl.birthDate}
                      onChange={(e) => updatePlayer(idx, { birthDate: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Modalidad</label>
                    <select
                      value={pl.modality}
                      onChange={(e) =>
                        updatePlayer(idx, {
                          modality: e.target.value as 'group' | 'private' | 'both',
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      <option value="group">Clases grupales</option>
                      <option value="private">Personalizado (1 a 1)</option>
                      <option value="both">Grupal + Personalizado</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Posición natural <span className="text-slate-400 font-normal">(opcional)</span>
                    </label>
                    <select
                      value={pl.position}
                      onChange={(e) => updatePlayer(idx, { position: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      <option value="">Por definir (lo evalúa el profe)</option>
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
                      value={pl.dominantFoot}
                      onChange={(e) =>
                        updatePlayer(idx, {
                          dominantFoot: e.target.value as
                            | ''
                            | 'derecho'
                            | 'izquierdo'
                            | 'ambidiestro',
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      <option value="">Por definir (lo evalúa el profe)</option>
                      <option value="derecho">Derecho</option>
                      <option value="izquierdo">Izquierdo</option>
                      <option value="ambidiestro">Ambidiestro</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Estatura en cm <span className="text-emerald-600 font-normal">(recomendado)</span>
                    </label>
                    <input
                      type="number"
                      min="60"
                      max="230"
                      step="0.5"
                      inputMode="decimal"
                      value={pl.heightCm}
                      onChange={(e) => updatePlayer(idx, { heightCm: e.target.value })}
                      placeholder="Ej. 155"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Peso en kg <span className="text-emerald-600 font-normal">(recomendado)</span>
                    </label>
                    <input
                      type="number"
                      min="15"
                      max="150"
                      step="0.5"
                      inputMode="decimal"
                      value={pl.weightKg}
                      onChange={(e) => updatePlayer(idx, { weightKg: e.target.value })}
                      placeholder="Ej. 48"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Objetivo general <span className="text-emerald-600 font-normal">(opcional)</span>
                    </label>
                    <input
                      value={pl.generalGoal}
                      onChange={(e) => updatePlayer(idx, { generalGoal: e.target.value })}
                      placeholder="Ej. Mantenerme en forma, Copa Perú, aprender fundamentos..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                    <div className="flex flex-wrap gap-1">
                      {PLAYER_GOAL_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updatePlayer(idx, { generalGoal: preset })}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition ${
                            pl.generalGoal === preset
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Uniforme opcional */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pl.requestUniform}
                      onChange={(e) => updatePlayer(idx, { requestUniform: e.target.checked })}
                      className="w-4 h-4 accent-emerald-600 rounded"
                    />
                    <Shirt className="w-4 h-4 text-emerald-600" />
                    Solicitar uniforme ({formatCurrencyPEN(academy.default_uniform_fee)})
                  </label>
                  {pl.requestUniform && (
                    <input
                      value={pl.uniformSize}
                      onChange={(e) => updatePlayer(idx, { uniformSize: e.target.value })}
                      placeholder="Talla (ej. 10, 12, S, M)"
                      className="w-36 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                Guardar y completar inscripción
              </>
            )}
          </button>

          <p className="text-center text-[11px] text-slate-400">
            Pack semanal referencial: {formatCurrencyPEN(academy.default_weekly_fee)} · El entrenador confirmará tu horario exacto.
          </p>
        </form>
      </div>
    </main>
  );
}

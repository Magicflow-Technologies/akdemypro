'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Loader2,
  CheckCircle2,
  Sparkles,
  LogOut,
  Settings,
  Send,
} from 'lucide-react';
import { InstallAppButton } from '@/components/pwa/InstallAppButton';
import { triggerAkdemyTour } from '@/components/coach/OnboardingTour';
import { TeamManagerSection } from '@/components/coach/TeamManagerSection';
import { ShareRegistrationModal } from '@/components/coach/ShareRegistrationModal';
import { canManageTeam, type MemberPermissions } from '@/lib/permissions';
import type { Academy } from '@/types/database';

interface AcademiaClientProps {
  academy: Academy;
  accountName: string;
  accountEmail: string;
  permissions: MemberPermissions;
}

export function AcademiaClient({
  academy,
  accountName,
  accountEmail,
  permissions,
}: AcademiaClientProps) {
  const router = useRouter();
  const isManager = canManageTeam(permissions);

  const [academyName, setAcademyName] = useState(academy.name);
  const [coachName, setCoachName] = useState(academy.coach_name);
  const [sport, setSport] = useState<'futbol' | 'voley'>(
    academy.sport === 'voley' ? 'voley' : 'futbol'
  );
  const [whatsapp, setWhatsapp] = useState(academy.whatsapp_phone || '');
  const [yape, setYape] = useState(academy.yape_number || '');
  const [plin, setPlin] = useState(academy.plin_number || '');
  const [holder, setHolder] = useState(academy.payment_holder_name || '');
  const [weeklyFee, setWeeklyFee] = useState(String(academy.default_weekly_fee || 50));
  const [monthlyFee, setMonthlyFee] = useState(String(academy.default_monthly_fee || 180));
  const [uniformFee, setUniformFee] = useState(String(academy.default_uniform_fee || 80));
  const [autoMonthlyReports, setAutoMonthlyReports] = useState(
    Boolean(academy.auto_monthly_reports)
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);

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
        sport,
        whatsapp_phone: whatsapp.trim() || null,
        yape_number: yape.trim() || null,
        plin_number: plin.trim() || null,
        payment_holder_name: holder.trim() || null,
        default_weekly_fee: Number(weeklyFee) || 50,
        default_monthly_fee: Number(monthlyFee) || 180,
        default_uniform_fee: Number(uniformFee) || 80,
        auto_monthly_reports: autoMonthlyReports,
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
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Settings className="w-6 h-6 text-emerald-600" />
            Mi Academia
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isManager
              ? 'Configuración general, Yape/Plin, tarifas y equipo de profesores'
              : `Conectado como ${accountName} (${accountEmail})`}
          </p>
        </div>

        {permissions.manage_sports && (
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-xs shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Link de inscripción</span>
            <span className="sm:hidden">Registro</span>
          </button>
        )}
      </div>

      <InstallAppButton />

      {isManager && <TeamManagerSection academyName={academy.name} />}

      {isManager && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">Datos de tu Academia y Cobros</h2>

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
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">
                Deporte de la Academia (adapta posiciones, mano/pierna hábil, rutinas e IA)
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSport('futbol')}
                  className={`py-2.5 px-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition ${
                    sport === 'futbol'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <span>⚽</span> Fútbol
                </button>
                <button
                  type="button"
                  onClick={() => setSport('voley')}
                  className={`py-2.5 px-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition ${
                    sport === 'voley'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <span>🏐</span> Vóley
                </button>
              </div>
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
              <label className="text-xs font-semibold text-slate-600">Tarifa semanal base (S/)</label>
              <input
                type="number"
                value={weeklyFee}
                onChange={(e) => setWeeklyFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Mensualidad base (S/)</label>
              <input
                type="number"
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">Precio uniforme (S/)</label>
              <input
                type="number"
                value={uniformFee}
                onChange={(e) => setUniformFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
            <input
              type="checkbox"
              checked={autoMonthlyReports}
              onChange={(e) => setAutoMonthlyReports(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-emerald-600 rounded shrink-0"
            />
            <div>
              <p className="text-xs font-bold text-slate-900">
                Generar Informes Mensuales IA automáticamente cada mes
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Al activarlo, el resumen mensual y proyección deportiva de cada jugador se crea automáticamente al iniciar cada mes (visible en la Ficha y en el Portal de Padres).
              </p>
            </div>
          </label>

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
      )}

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

      {isManager && (
        <div className="bg-violet-50 border border-violet-200 rounded-3xl p-5 space-y-2.5">
          <h3 className="text-sm font-bold text-violet-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-violet-600" />
            Cargar datos piloto de ejemplo
          </h3>
          <p className="text-xs text-violet-800/80">
            Crea un escenario realista (gemelos, hermanos en distintas categorías, horarios, cobros atrasados y 2 evaluaciones quincenales) para probar el portal de padres de inmediato.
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
      )}

      <button
        type="button"
        onClick={handleLogout}
        className="w-full py-3 rounded-2xl bg-white border border-slate-200 hover:border-red-200 text-red-600 font-bold text-sm inline-flex items-center justify-center gap-2 lg:hidden"
      >
        <LogOut className="w-4 h-4" />
        Cerrar sesión
      </button>

      {showShareModal && (
        <ShareRegistrationModal academy={academy} onClose={() => setShowShareModal(false)} />
      )}
    </div>
  );
}

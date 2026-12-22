'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trophy, Loader2, CheckCircle2 } from 'lucide-react';

export default function OnboardingPage() {
  const router = useRouter();
  const [academyName, setAcademyName] = useState('');
  const [coachName, setCoachName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [yape, setYape] = useState('');
  const [plin, setPlin] = useState('');
  const [holderName, setHolderName] = useState('');
  const [weeklyFee, setWeeklyFee] = useState('50');
  const [uniformFee, setUniformFee] = useState('80');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateAcademy(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/coach/academy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: academyName.trim(),
          coach_name: coachName.trim(),
          whatsapp_phone: whatsapp.trim() || null,
          yape_number: yape.trim() || null,
          plin_number: plin.trim() || null,
          payment_holder_name: holderName.trim() || coachName.trim(),
          default_weekly_fee: Number(weeklyFee) || 50,
          default_uniform_fee: Number(uniformFee) || 80,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo guardar tu academia');

      router.push('/hoy');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar tu academia');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Configura tu Academia</h1>
            <p className="text-xs text-slate-500">
              Solo te tomará 1 minuto. Luego podrás editar todo cuando quieras.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateAcademy} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Nombre de tu Academia *</label>
              <input
                required
                value={academyName}
                onChange={(e) => setAcademyName(e.target.value)}
                placeholder="Ej. Academia Fútbol Elite"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Tu Nombre (Entrenador) *</label>
              <input
                required
                value={coachName}
                onChange={(e) => setCoachName(e.target.value)}
                placeholder="Ej. Prof. Carlos"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Tu WhatsApp (9 dígitos Perú)</label>
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="Ej. 999888777"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
              Datos para cobros (aparecen en el Portal de Padres)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Número Yape</label>
                <input
                  value={yape}
                  onChange={(e) => setYape(e.target.value)}
                  placeholder="999888777"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Número Plin (opcional)</label>
                <input
                  value={plin}
                  onChange={(e) => setPlin(e.target.value)}
                  placeholder="999888777"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Titular de la cuenta</label>
              <input
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Ej. Carlos Mendoza"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Pack semanal base (S/)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={weeklyFee}
                onChange={(e) => setWeeklyFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Precio uniforme (S/)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={uniformFee}
                onChange={(e) => setUniformFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Guardar y empezar
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

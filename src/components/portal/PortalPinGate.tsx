'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trophy, Lock, Loader2, ArrowRight } from 'lucide-react';

interface PortalPinGateProps {
  token: string;
  academyName: string;
  coachName: string;
}

export function PortalPinGate({ token, academyName, coachName }: PortalPinGateProps) {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/portal/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, pin: pin.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'PIN incorrecto');
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al validar PIN');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-emerald-900 via-emerald-950 to-slate-950 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30">
            <Trophy className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">{academyName}</h1>
          <p className="text-xs text-emerald-200/80">Portal Familiar · {coachName}</p>
        </div>

        <form
          onSubmit={handleVerify}
          className="bg-white rounded-3xl p-6 shadow-2xl space-y-5"
        >
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
              <Lock className="w-3.5 h-3.5" /> Acceso Privado Familiar
            </div>
            <p className="text-xs text-slate-500 pt-1">
              Ingresa tu PIN de 4 dígitos (normalmente los últimos 4 números de tu WhatsApp).
            </p>
          </div>

          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            required
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            className="w-full text-center text-3xl font-extrabold tracking-[0.5em] py-4 rounded-2xl border-2 border-slate-200 focus:border-emerald-500 outline-none text-slate-900"
          />

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || pin.length < 4}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                Ver progreso de mi hijo
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-[11px] text-emerald-200/50">
          Protegido para la privacidad de menores · Impulsado por AKdemypro
        </p>
      </div>
    </main>
  );
}

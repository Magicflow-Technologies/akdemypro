'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, Lock, Loader2, ArrowRight, MessageCircle, Sparkles } from 'lucide-react';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'trial'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const adminWhatsApp = process.env.NEXT_PUBLIC_ADMIN_WHATSAPP || '';
  const trialWhatsAppUrl = buildWhatsAppLink(
    adminWhatsApp,
    '¡Hola! Quiero probar la plataforma AKdemypro para mi academia de fútbol (prueba gratis de 30 días) ⚽🙌'
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ocurrió un error al iniciar sesión');
      }

      router.push('/hoy');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-emerald-900 via-emerald-950 to-slate-950 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/icons/icon-192.png"
            alt="AKdemypro"
            className="w-20 h-20 mx-auto rounded-3xl shadow-xl shadow-emerald-950/50 border border-white/10"
          />
          <h1 className="text-3xl font-extrabold text-white tracking-tight">AKdemypro</h1>
          <p className="text-emerald-200/80 text-sm">
            Panel del Entrenador · Alumnos, Cobros y Progreso
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2.5 text-sm font-semibold rounded-xl transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('trial');
                setError(null);
              }}
              className={`py-2.5 text-sm font-semibold rounded-xl transition ${
                mode === 'trial' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              Probar Gratis
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Correo o Usuario
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="profe@academia.pe o tu usuario"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-md shadow-emerald-600/20"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Entrar a mi Academia
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                <Sparkles className="w-3.5 h-3.5" />
                30 días de prueba gratis
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-extrabold text-slate-900">
                  ¿Quieres usar AKdemypro en tu academia?
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Escríbenos por WhatsApp y te enviaremos tu{' '}
                  <strong className="text-slate-700">enlace exclusivo de acceso</strong> para activar
                  tu cuenta con 30 días gratis (incluye Portal de Padres y Asistente IA por voz).
                </p>
              </div>

              <a
                href={trialWhatsAppUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-md shadow-emerald-600/20"
              >
                <MessageCircle className="w-5 h-5" />
                Solicitar prueba por WhatsApp
              </a>

              <p className="text-[11px] text-slate-400">
                ¿Ya recibiste tu enlace de invitación? Ábrelo directamente desde el mensaje de WhatsApp.
              </p>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-emerald-200/60">
          ¿Eres padre de familia? Abre el enlace enviado por tu entrenador por WhatsApp.
        </p>
      </div>
    </main>
  );
}

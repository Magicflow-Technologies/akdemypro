import Link from 'next/link';
import { Database, KeyRound, CheckCircle2, Terminal } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export default function SetupPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="min-h-screen bg-gradient-to-b from-emerald-950 via-slate-900 to-slate-950 text-white px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-2xl bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Conectar Supabase Autoalojado</h1>
            <p className="text-slate-400 text-sm">
              AKdemypro — Etapa 1 listo para conectarse a tu VPS privado
            </p>
          </div>
        </div>

        {configured ? (
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
              <div>
                <p className="font-semibold text-emerald-200">¡Variables detectadas correctamente!</p>
                <p className="text-xs text-emerald-300/80">Ya puedes iniciar sesión con tu cuenta de entrenador.</p>
              </div>
            </div>
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition"
            >
              Ir al Login
            </Link>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-slate-300">
            <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-4 space-y-2">
              <p className="font-semibold text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                Paso 1: Ejecuta la migración SQL en tu Supabase Studio
              </p>
              <p className="text-slate-400">
                Abre el <strong>SQL Editor</strong> de tu Supabase autoalojado y ejecuta el archivo:
              </p>
              <code className="block bg-slate-950 text-emerald-300 px-3 py-2 rounded-xl text-xs">
                supabase/migrations/001_etapa1_schema.sql
              </code>
            </div>

            <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-4 space-y-2">
              <p className="font-semibold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                Paso 2: Crea tu archivo .env.local
              </p>
              <p className="text-slate-400">
                Copia <code>.env.example</code> a <code>.env.local</code> con las credenciales de tu VPS:
              </p>
              <pre className="bg-slate-950 text-slate-200 p-3 rounded-xl text-xs overflow-x-auto leading-relaxed">
{`NEXT_PUBLIC_SUPABASE_URL=https://tu-supabase.tudominio.com
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
PORTAL_SESSION_SECRET=una_clave_larga_aleatoria_de_32_caracteres
NEXT_PUBLIC_APP_URL=http://localhost:3000`}
              </pre>
            </div>

            <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-4 space-y-1">
              <p className="font-semibold text-white">Paso 3: Reinicia el servidor</p>
              <p className="text-slate-400">
                Detén y vuelve a correr <code>npm run dev</code> (o <code>npm run build && npm start</code> en tu VPS) y recarga esta página.
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

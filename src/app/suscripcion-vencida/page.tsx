'use client';

import { useRouter } from 'next/navigation';
import { Clock, MessageCircle, LogOut } from 'lucide-react';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export default function SuscripcionVencidaPage() {
  const router = useRouter();
  const adminWhatsApp = process.env.NEXT_PUBLIC_ADMIN_WHATSAPP || '';
  const renewUrl = buildWhatsAppLink(
    adminWhatsApp,
    '¡Hola! Mi periodo de prueba / suscripción en AKdemypro venció y quiero renovarlo por Yape/Plin 🙌⚽'
  );

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl p-7 shadow-2xl text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
          <Clock className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold text-slate-900">
            Tu periodo de prueba ha finalizado
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            No te preocupes: <strong>todos tus alumnos, pagos y reportes siguen guardados</strong>.
            Escríbenos por WhatsApp para reactivar tu cuenta al instante por Yape o Plin.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <a
            href={renewUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
          >
            <MessageCircle className="w-5 h-5" />
            Renovar ahora por WhatsApp
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </div>
    </main>
  );
}

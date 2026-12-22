'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Sun,
  Users,
  Wallet,
  CalendarDays,
  LogOut,
  ClipboardCheck,
  HelpCircle,
  ShieldCheck,
  Settings,
} from 'lucide-react';
import { triggerAkdemyTour } from '@/components/coach/OnboardingTour';
import { canAccessPaymentsTab, type MemberPermissions } from '@/lib/permissions';

interface CoachNavProps {
  academyName: string;
  coachName: string;
  isAdmin?: boolean;
  trialDaysLeft?: number | null;
  permissions: MemberPermissions;
}

const ALL_NAV_ITEMS = [
  { href: '/hoy', label: 'Hoy', icon: Sun, tourId: 'nav-hoy' },
  { href: '/alumnos', label: 'Alumnos', icon: Users, tourId: 'nav-alumnos' },
  { href: '/pagos', label: 'Pagos', icon: Wallet, tourId: 'nav-pagos' },
  { href: '/horario', label: 'Horario', icon: CalendarDays, tourId: 'nav-horario' },
];

export function CoachNav({
  academyName,
  coachName,
  isAdmin,
  trialDaysLeft,
  permissions,
}: CoachNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = ALL_NAV_ITEMS.filter((item) => {
    if (item.href === '/pagos') return canAccessPaymentsTab(permissions);
    return true;
  });

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <>
      {/* Header móvil */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 h-14 flex items-center justify-between lg:hidden">
        <Link href="/hoy" className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icons/icon-192.png"
            alt="AKdemypro"
            className="w-8 h-8 rounded-xl shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">{academyName}</p>
            <p className="text-[11px] text-slate-500 truncate">{coachName}</p>
          </div>
        </Link>
        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 text-emerald-400 text-[11px] font-bold"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={triggerAkdemyTour}
            aria-label="Ver guía de uso"
            title="Ver guía de uso"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <Link
            href="/academia"
            aria-label="Mi Academia y configuración"
            title="Mi Academia"
            className={`p-2 rounded-xl transition ${
              pathname.startsWith('/academia')
                ? 'bg-slate-900 text-emerald-400'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Settings className="w-4 h-4" />
          </Link>
          {permissions.manage_attendance && (
            <Link
              href="/asistencia"
              data-tour="nav-asistencia"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Asistencia
            </Link>
          )}
        </div>
      </header>

      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <img
            src="/icons/icon-192.png"
            alt="AKdemypro"
            className="w-10 h-10 rounded-xl shrink-0 shadow-sm"
          />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 truncate text-sm">{academyName}</p>
            <p className="text-xs text-slate-500 truncate">{coachName}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tour={item.tourId}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition ${
                  active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}

          <Link
            href="/academia"
            className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition ${
              pathname.startsWith('/academia')
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Settings className="w-5 h-5" />
            Mi Academia
          </Link>

          {permissions.manage_attendance && (
            <div className="pt-3 mt-3 border-t border-slate-100">
              <Link
                href="/asistencia"
                data-tour="nav-asistencia"
                className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition ${
                  pathname.startsWith('/asistencia')
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/70'
                }`}
              >
                <ClipboardCheck className="w-5 h-5" />
                Tomar Asistencia
              </Link>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-slate-100 space-y-1">
          {trialDaysLeft !== null && trialDaysLeft !== undefined && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 mb-1">
              ⏳ Prueba gratis: quedan {trialDaysLeft} día(s)
            </div>
          )}
          {isAdmin && (
            <Link
              href="/admin"
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold bg-slate-900 text-emerald-400 hover:bg-slate-800 transition"
            >
              <ShieldCheck className="w-4 h-4" />
              Panel Admin
            </Link>
          )}
          <button
            type="button"
            onClick={triggerAkdemyTour}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 transition"
          >
            <HelpCircle className="w-4 h-4" />
            Ver guía de uso
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-red-600 transition"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Bottom Navigation Móvil */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pb-safe">
        <div
          className={`grid h-16 ${
            navItems.length === 3 ? 'grid-cols-3' : 'grid-cols-4'
          }`}
        >
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tour={item.tourId}
                className={`flex flex-col items-center justify-center gap-1 transition ${
                  active ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full transition ${
                    active ? 'bg-emerald-50' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-semibold">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

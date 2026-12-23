import { requireCoachAcademy, getTrialDaysLeft, isSuperAdmin } from '@/lib/academy-server';
import { CoachNav } from '@/components/coach/CoachNav';
import { AiAssistantWidget } from '@/components/coach/AiAssistantWidget';
import { OnboardingTour } from '@/components/coach/OnboardingTour';
import { TopInstallBanner } from '@/components/pwa/TopInstallBanner';

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const { academy, account, permissions, billingAccount } = await requireCoachAcademy();
  const trialDaysLeft = getTrialDaysLeft(billingAccount);

  return (
    <div className="min-h-screen bg-slate-50">
      <TopInstallBanner />
      <CoachNav
        academyName={academy.name}
        coachName={account.full_name}
        isAdmin={isSuperAdmin(account)}
        trialDaysLeft={trialDaysLeft}
        permissions={permissions}
      />
      <main className="lg:pl-64 pb-24 lg:pb-10">
        <div className="max-w-5xl mx-auto px-4 py-5 sm:px-6 lg:py-8">{children}</div>
      </main>
      {permissions.use_ai_assistant && (
        <AiAssistantWidget
          canViewRevenue={permissions.view_revenue}
          sport={academy.sport}
        />
      )}
      <OnboardingTour
        academyId={academy.id}
        academyName={academy.name}
        coachName={account.full_name}
      />
    </div>
  );
}

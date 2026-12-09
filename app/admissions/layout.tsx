import type { Metadata } from 'next';
import { AdmissionsFooter, AdmissionsHeader } from '@/components/admissions/AdmissionsHeader';
import { AdmissionsGate } from '@/components/admissions/AdmissionsGate';

export const metadata: Metadata = {
  title: {
    default: 'DoLearnn Admissions: requirements, cut-off marks and guidance',
    template: '%s · DoLearnn Admissions',
  },
  description:
    'Explore Nigerian universities and courses, check admission requirements and past cut-off marks, calculate your aggregate and see where you are eligible. Every record shows its source.',
  // Staff-only while it is being built; keep it out of search results.
  robots: { index: false, follow: false },
};

export default function AdmissionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdmissionsGate>
      <div className="flex min-h-screen flex-col bg-gray-50/60 antialiased dark:bg-background">
        <AdmissionsHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5 sm:px-6 sm:py-8">{children}</main>
        <AdmissionsFooter />
      </div>
    </AdmissionsGate>
  );
}

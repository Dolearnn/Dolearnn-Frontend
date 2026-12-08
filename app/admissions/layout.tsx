import type { Metadata } from 'next';
import { AdmissionsFooter, AdmissionsHeader } from '@/components/admissions/AdmissionsHeader';

export const metadata: Metadata = {
  title: {
    default: 'DoLearnn Admissions: requirements, cut-off marks and guidance',
    template: '%s · DoLearnn Admissions',
  },
  description:
    'Explore Nigerian universities and courses, check admission requirements and past cut-off marks, calculate your aggregate and see where you are eligible. Every record shows its source.',
};

export default function AdmissionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-gray-50/60 dark:bg-background">
      <AdmissionsHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <AdmissionsFooter />
    </div>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { School } from 'lucide-react';
import { useAdmissionsUser, useCapabilities } from '@/components/admissions/auth';
import { signInHref } from '@/lib/admissions';
import { dashboardPathForRole } from '@/lib/api/auth';

/**
 * DoLearnn Admissions is not open to learners yet. Only DoLearnn admins and
 * admissions staff see it; everyone else gets a "coming soon" screen.
 */
export function AdmissionsGate({ children }: { children: React.ReactNode }) {
  const { ready, user } = useAdmissionsUser();
  const isAdmin = user?.role === 'ADMIN';
  const { data, isLoading } = useCapabilities(Boolean(user) && !isAdmin);

  if (!ready || (user && !isAdmin && isLoading)) return <Splash />;
  if (isAdmin || data?.staffRole) return <>{children}</>;
  return <ComingSoon signedInHome={user ? dashboardPathForRole(user.role) : null} />;
}

function Splash() {
  return <div className="min-h-screen bg-gray-50/60 dark:bg-background" aria-busy="true" />;
}

function ComingSoon({ signedInHome }: { signedInHome: string | null }) {
  const pathname = usePathname() || '/admissions';
  const next = pathname.startsWith('/admissions') ? pathname : `/admissions${pathname === '/' ? '' : pathname}`;
  // On admissions.dolearnn.com "/" is the admissions home, so send people to the main site.
  const home = pathname.startsWith('/admissions') ? '/' : 'https://dolearnn.com';

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50/60 px-4 dark:bg-background">
      <div className="w-full max-w-sm rounded-3xl border border-gray-200 bg-white px-6 py-8 text-center dark:border-border dark:bg-card">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand dark:bg-muted dark:text-foreground">
          <School className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="text-lg font-semibold text-gray-950 dark:text-foreground">DoLearnn Admissions is coming soon</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">
          We are still putting it together. Keep practising in the meantime and we will let you know when it opens.
        </p>
        <Link
          href={signedInHome ?? home}
          className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          {signedInHome ? 'Back to my dashboard' : 'Go to DoLearnn'}
        </Link>
        {!signedInHome && (
          <Link href={signInHref(next)} className="mt-3 inline-block text-xs font-medium text-gray-500 hover:text-gray-800 dark:text-muted-foreground">
            Staff sign in
          </Link>
        )}
      </div>
    </div>
  );
}

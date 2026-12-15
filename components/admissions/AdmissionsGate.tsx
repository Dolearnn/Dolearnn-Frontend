'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { School } from 'lucide-react';
import { useAdmissionsUser } from '@/components/admissions/auth';
import { featureForPath, LearnerViewBar, normaliseAdmissionsPath, useLaunch } from '@/components/admissions/launch';
import { NotifyForm } from '@/components/admissions/NotifyForm';
import { signInHref } from '@/lib/admissions';
import { dashboardPathForRole } from '@/lib/api/auth';

/**
 * DoLearnn Admissions opens to learners in steps, set in the console (see launch.tsx).
 * A page that is not open yet shows a "coming soon" screen with the sign-up form.
 * Staff, admins and localhost see everything.
 */
export function AdmissionsGate({ children }: { children: React.ReactNode }) {
  const { user } = useAdmissionsUser();
  const launch = useLaunch();
  const path = normaliseAdmissionsPath(usePathname() || '/admissions');

  if (launch.loading) return <Splash />;
  const feature = featureForPath(path);
  const open = launch.full || (feature !== 'staff' && launch.can(feature));
  if (open)
    return (
      <>
        <LearnerViewBar />
        {children}
      </>
    );
  return (
    <>
      <LearnerViewBar />
      <ComingSoon path={path} reason={feature === 'staff' ? 'staff' : launch.stage === 'CLOSED' ? 'closed' : launch.stage === 'OPEN' ? 'advisers' : 'stepA'} signedInHome={user ? dashboardPathForRole(user.role) : null} />
    </>
  );
}

function Splash() {
  return <div className="min-h-screen bg-gray-50/60 dark:bg-background" aria-busy="true" />;
}

type Reason = 'closed' | 'stepA' | 'advisers' | 'staff';

const copy: Record<Exclude<Reason, 'closed'>, { title: string; body: string }> = {
  stepA: {
    title: 'This part is not open yet',
    body: 'Course requirements and JAMB subjects are open now. Cut-off marks, the aggregate calculator and advisers come next. Leave your WhatsApp number and we will tell you when they open.',
  },
  advisers: {
    title: 'Advisers are not available yet',
    body: 'We are still choosing the admission advisers. Leave your WhatsApp number and we will tell you when you can book one.',
  },
  staff: {
    title: 'This page is for DoLearnn staff',
    body: 'Sign in with a staff account to open the admissions console.',
  },
};

function ComingSoon({ path, reason, signedInHome }: { path: string; reason: Reason; signedInHome: string | null }) {
  // On admissions.dolearnn.com "/" is the admissions home, so send people to the main site.
  const onSubdomain = !(usePathname() || '').startsWith('/admissions');
  const home = onSubdomain ? 'https://dolearnn.com' : '/';

  return (
    <div className="flex min-h-screen items-start justify-center bg-gray-50/60 px-4 py-10 dark:bg-background sm:items-center">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white px-5 py-7 text-center dark:border-border dark:bg-card sm:px-6">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/10 text-brand dark:bg-muted dark:text-foreground">
          <School className="h-6 w-6" aria-hidden />
        </span>
        {reason !== 'closed' ? (
          <>
            <h1 className="text-lg font-semibold text-gray-950 [text-wrap:balance] dark:text-foreground">{copy[reason].title}</h1>
            <p className="mt-2 text-sm text-gray-600 [text-wrap:pretty] dark:text-muted-foreground">{copy[reason].body}</p>
            <Link href={reason === 'stepA' ? '/admissions/requirements' : '/admissions'} className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90">
              {reason === 'stepA' ? 'Check course requirements' : 'Go to DoLearnn Admissions'}
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold text-gray-950 [text-wrap:balance] dark:text-foreground">DoLearnn Admissions is coming soon</h1>
            <p className="mt-2 text-sm text-gray-600 [text-wrap:pretty] dark:text-muted-foreground">
              Course requirements, JAMB subjects and past cut-off marks for Nigerian universities, with the source of every rule. Leave your WhatsApp number and we will tell you when it opens.
            </p>
          </>
        )}

        {reason !== 'staff' && (
          <div className="mt-6 border-t border-gray-100 pt-5 dark:border-border">
            <NotifyForm compact />
          </div>
        )}

        <Link href={signedInHome ?? home} className="mt-5 inline-flex min-h-[44px] items-center text-sm font-medium text-gray-600 hover:text-brand dark:text-muted-foreground">
          {signedInHome ? 'Back to my dashboard' : 'Keep practising on DoLearnn'}
        </Link>
        {!signedInHome && (
          <div>
            <Link href={signInHref(path)} className="inline-flex min-h-[40px] items-center text-xs font-medium text-gray-400 hover:text-gray-800 dark:text-muted-foreground">
              Staff sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

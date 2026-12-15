'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { getLaunch, type LaunchStage } from '@/lib/api/admissions';
import { useAdmissionsUser, useCapabilities } from '@/components/admissions/auth';

/*
 * Opening DoLearnn Admissions to learners in steps (set in the console's Settings):
 *   CLOSED     only the "coming soon" page with its sign-up form
 *   DIRECTORY  step A: universities, courses and requirements; no cut-offs,
 *              calculator, accounts or advisers
 *   OPEN       step B: everything; advisers only once one is approved
 * Staff, admins and localhost see everything, unless they choose to view as a learner.
 */

export type Feature = 'directory' | 'tools' | 'account' | 'advisers';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const AS_LEARNER_KEY = 'adm-view-as-learner';

function isLocalPreview() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return LOCAL_HOSTS.has(host) || host.endsWith('.localhost');
}

/** `?as=learner` lets staff see the site as learners do at the current stage; `?as=staff` goes back. */
function useViewAsLearner() {
  const [asLearner, setAsLearner] = useState(false);
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('as');
    if (param === 'learner') window.sessionStorage.setItem(AS_LEARNER_KEY, '1');
    if (param === 'staff') window.sessionStorage.removeItem(AS_LEARNER_KEY);
    setAsLearner(window.sessionStorage.getItem(AS_LEARNER_KEY) === '1');
  }, []);
  return asLearner;
}

export function normaliseAdmissionsPath(pathname: string) {
  return pathname.startsWith('/admissions') ? pathname : `/admissions${pathname === '/' ? '' : pathname}`;
}

export function useLaunch() {
  const { ready, user } = useAdmissionsUser();
  const asLearner = useViewAsLearner();
  const isAdmin = user?.role === 'ADMIN';
  const local = ready && isLocalPreview();
  const caps = useCapabilities(Boolean(user) && !isAdmin);
  const launch = useQuery({ queryKey: ['adm', 'launch'], queryFn: getLaunch, staleTime: 60_000, retry: 1 });

  const staff = local || isAdmin || Boolean(caps.data?.staffRole);
  const full = staff && !asLearner;
  const loading = !ready || (Boolean(user) && !isAdmin && caps.isLoading) || (!full && launch.isLoading);
  // If the stage cannot be read, stay closed rather than open everything.
  const stage: LaunchStage = launch.data?.stage ?? 'CLOSED';
  const advisers = Boolean(launch.data?.advisers);

  const can = (feature: Feature) => {
    if (full) return true;
    if (feature === 'directory') return stage !== 'CLOSED';
    if (feature === 'advisers') return advisers;
    return stage === 'OPEN';
  };

  return { loading, staff, full, asLearner, stage, can };
}

/** Which feature a page belongs to. Pages not listed here open with the directory. */
export function featureForPath(path: string): Feature | 'staff' {
  if (path.startsWith('/admissions/manage')) return 'staff';
  if (path.startsWith('/admissions/consult/') || path === '/admissions/consult') return 'advisers';
  if (path.startsWith('/admissions/dashboard') || path.startsWith('/admissions/consultant')) return 'account';
  if (path.startsWith('/admissions/cut-off-marks') || path.startsWith('/admissions/compare')) return 'tools';
  return 'directory';
}

/** Shows its children only once a feature is open (for server-rendered pages). */
export function WhenOpen({ feature, children }: { feature: Feature; children: React.ReactNode }) {
  const launch = useLaunch();
  return launch.can(feature) ? <>{children}</> : null;
}

/** A thin bar for staff who are viewing the site as a learner. */
export function LearnerViewBar() {
  const { staff, asLearner, stage } = useLaunch();
  const pathname = usePathname() || '/admissions';
  if (!staff || !asLearner) return null;
  const stageName = stage === 'CLOSED' ? 'coming soon' : stage === 'DIRECTORY' ? 'step A, requirements only' : 'fully open';
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900 print:hidden dark:bg-amber-500/20 dark:text-amber-200">
      <Eye className="h-3.5 w-3.5 flex-none" aria-hidden />
      <span>
        You are seeing what learners see ({stageName}).{' '}
        {/* A full page load, so every part of the site reads the change. */}
        <a href={`${pathname}?as=staff`} className="underline underline-offset-2">
          Back to the staff view
        </a>
      </span>
    </div>
  );
}

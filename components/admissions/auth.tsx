'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { LockKeyhole } from 'lucide-react';
import { getAuthToken, getAuthUser, type AuthUser } from '@/lib/api/auth-storage';
import { getCapabilities } from '@/lib/api/admissions';
import { registerHref, signInHref } from '@/lib/admissions';
import { ButtonLink, EmptyState, LoadingCards } from '@/components/admissions/ui';

/** The signed-in user from local storage. `ready` is false until the first client render. */
export function useAdmissionsUser() {
  const [state, setState] = useState<{ ready: boolean; user: AuthUser | null }>({ ready: false, user: null });
  useEffect(() => {
    const read = () => setState({ ready: true, user: getAuthToken() ? getAuthUser() : null });
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);
  return state;
}

/** Admissions staff role, permissions and consultant status for the signed-in user. */
export function useCapabilities(enabled = true) {
  const { user } = useAdmissionsUser();
  return useQuery({
    queryKey: ['adm', 'capabilities', user?.id],
    queryFn: getCapabilities,
    enabled: enabled && Boolean(user),
    staleTime: 5 * 60_000,
  });
}

export function useCan(permission: string) {
  const { data } = useCapabilities();
  return Boolean(data?.permissions.includes(permission));
}

/** Shows a sign-in prompt instead of the page when nobody is signed in. */
export function RequireSignIn({ children, reason }: { children: ReactNode; reason?: string }) {
  const { ready, user } = useAdmissionsUser();
  const pathname = usePathname() || '/admissions';
  // On admissions.dolearnn.com the browser path has no /admissions prefix.
  const next = pathname.startsWith('/admissions') ? pathname : `/admissions${pathname === '/' ? '' : pathname}`;

  if (!ready) return <LoadingCards count={2} />;
  if (!user)
    return (
      <EmptyState
        icon={LockKeyhole}
        title="Sign in to continue"
        action={
          <div className="grid gap-2">
            <ButtonLink href={signInHref(next)} block>
              Sign in
            </ButtonLink>
            <ButtonLink href={registerHref(next)} variant="secondary" block>
              Create a free account
            </ButtonLink>
          </div>
        }
      >
        {reason ?? 'Your admissions profile, reports and bookings are private to your DoLearnn account.'}
      </EmptyState>
    );
  return <>{children}</>;
}

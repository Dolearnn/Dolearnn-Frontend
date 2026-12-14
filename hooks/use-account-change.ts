import { useEffect, useState } from 'react';
import { dashboardPathForRole } from '@/lib/api/auth';
import { getAuthUser, type AuthUser } from '@/lib/api/auth-storage';

/**
 * Every tab, and the installed app, share one sign-in. When another one signs
 * in to a different account or signs out, this page still shows the old
 * account while its requests go out as the new one. Returns true from that
 * moment, and reloads into the account that is signed in now.
 *
 * The caller must stop showing the page when this is true: an open quiz then
 * closes before the reload, so its answers stay with the learner who gave
 * them and an exam's "Leave page?" question does not hold the reload up.
 */
export function useAccountChange(shown: AuthUser | null) {
  const [changed, setChanged] = useState(false);
  const shownId = shown?.id;

  useEffect(() => {
    if (!shownId) return;
    const check = () => {
      if (getAuthUser()?.id !== shownId) setChanged(true);
    };
    // "storage" comes from other tabs at once. A sleeping app can miss it, so
    // look again whenever it comes back to the front.
    window.addEventListener('storage', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('storage', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [shownId]);

  useEffect(() => {
    if (!changed) return;
    const user = getAuthUser();
    // A full page load also drops the old account's data from memory.
    window.location.replace(user ? dashboardPathForRole(user.role) : '/login');
  }, [changed]);

  return changed;
}

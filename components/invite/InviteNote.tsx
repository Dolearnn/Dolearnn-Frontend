'use client';

import { useEffect, useState } from 'react';
import { Gift } from 'lucide-react';
import { checkInvite } from '@/lib/api/invites';
import { rememberSignupSource, signupSource } from '@/lib/signup-source';

/** On the sign-up page, for someone who came from a learner's link: what they get. */
export default function InviteNote() {
  const [invite, setInvite] = useState<{ days: number; ambassador?: boolean } | null>(null);

  useEffect(() => {
    // The app saves the link's code after this runs, so save it here first.
    rememberSignupSource();
    const code = signupSource()?.ref;
    if (!code) return;
    let closed = false;
    checkInvite(code)
      .then((found) => !closed && found.valid && setInvite(found))
      .catch(() => undefined);
    return () => {
      closed = true;
    };
  }, []);

  if (!invite) return null;
  return (
    <p role="status" className="mb-6 flex items-start gap-3 rounded-2xl bg-accent2-50 p-4 text-sm leading-6 text-gray-900 dark:bg-accent2-500/10 dark:text-foreground">
      <Gift className="mt-0.5 h-5 w-5 shrink-0 text-accent2-600 dark:text-accent2-300" aria-hidden />
      <span>
        <strong className="font-semibold">A friend invited you: {invite.days} days of Pro, free.</strong> It starts when you create your account. Nothing to pay, and it
        ends by itself.
        {invite.ambassador && ' Your friend is a DoLearnn ambassador: they will see your first name and whether you pay for Pro.'}
      </span>
    </p>
  );
}

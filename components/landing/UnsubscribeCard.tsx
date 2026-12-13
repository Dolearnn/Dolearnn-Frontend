'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { turnOffReminders } from '@/lib/api/public';

// Asks for one tap: email scanners open links automatically, and that must not unsubscribe anyone.
export default function UnsubscribeCard({ userId, code }: { userId: string; code: string }) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'done' | 'error'>('idle');
  const validLink = Boolean(userId && code);
  // From the waitlist or newsletter: there is no account to log in to.
  const hasAccount = !userId.startsWith('lead:');

  const stop = async () => {
    setStatus('pending');
    try {
      await turnOffReminders({ userId, code });
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  if (status === 'done') {
    return (
      <>
        <h1 className="text-2xl font-bold text-brand">Emails are off</h1>
        <p className="mt-2 text-gray-600">
          We won&apos;t send you any more of these emails.{hasAccount && ' You can turn them back on under Notifications.'}
        </p>
        <Button asChild className="mt-6 rounded-full">
          <Link href={hasAccount ? '/student' : '/'}>Go to DoLearnn</Link>
        </Button>
      </>
    );
  }

  if (!validLink || status === 'error') {
    return (
      <>
        <h1 className="text-2xl font-bold text-brand">This link isn&apos;t working</h1>
        <p className="mt-2 text-gray-600">
          Log in and go to Notifications to turn off email reminders.
        </p>
        <Button asChild className="mt-6 rounded-full">
          <Link href="/login">Log in</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">Stop these emails?</h1>
      <p className="mt-2 text-gray-600">
        {hasAccount
          ? 'You will stop getting reminders and messages by email. Your account and progress stay the same.'
          : 'We will not email you about DoLearnn again.'}
      </p>
      <Button className="mt-6 rounded-full" disabled={status === 'pending'} onClick={stop}>
        {status === 'pending' ? 'Saving…' : 'Stop emails'}
      </Button>
    </>
  );
}

'use client';

import { useMutation } from '@tanstack/react-query';
import { Check, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { sendResetLink } from '@/lib/api/admin';

/**
 * On a "Learner locked out" alert: emails the learner a reset link, then
 * offers a ready-written WhatsApp message with the same link when the learner
 * gave a number.
 */
export default function SendResetLink({ userId }: { userId: string }) {
  const send = useMutation({ mutationFn: () => sendResetLink(userId) });

  if (send.isSuccess) {
    const { emailed, whatsappUrl } = send.data;
    return (
      <div className="mt-2 space-y-2" role="status">
        <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          {emailed ? (
            <>
              <Check className="h-4 w-4" aria-hidden /> Reset link emailed
            </>
          ) : (
            <span className="text-red-600">The email could not be sent.</span>
          )}
        </p>
        {whatsappUrl ? (
          <Button asChild variant="outline" className="h-10 rounded-full">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="mr-2 h-4 w-4" aria-hidden /> Send it on WhatsApp too
            </a>
          </Button>
        ) : (
          <p className="text-xs text-gray-500 dark:text-muted-foreground">No WhatsApp number on this account.</p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-2">
      <Button className="h-10 rounded-full" onClick={() => send.mutate()} disabled={send.isPending}>
        {send.isPending ? 'Sending…' : 'Send reset link'}
      </Button>
      {send.isError && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {send.error instanceof Error ? send.error.message : 'Could not send the link. Please try again.'}
        </p>
      )}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail, MessageCircle } from 'lucide-react';
import { timeAgo } from '@/components/admin/activity/format';
import { idlePill, selectedPill } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { LEAD_STATUS_LABELS, peopleKeys, saveLeadStatus, type LeadStatus, type Person } from '@/lib/api/people';
import { cn } from '@/lib/utils';

const SOURCES = { WAITLIST: 'the waitlist', NEWSLETTER: 'the newsletter' };

function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('0') && digits.length === 11 ? `234${digits.slice(1)}` : digits;
}

/** Someone who left their email and has no account yet: how to reach them, and how far that got. */
export default function LeadPanel({ lead, onClose }: { lead: Person; onClose: () => void }) {
  const [status, setStatus] = useState<LeadStatus>(lead.leadStatus ?? 'NEW');
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (next: LeadStatus) => saveLeadStatus(lead.id, next),
    onSuccess: (_, next) => {
      setStatus(next);
      void client.invalidateQueries({ queryKey: peopleKeys.all });
    },
  });
  const firstName = lead.name?.trim().split(/\s+/)[0];
  const text = `Hi${firstName ? ` ${firstName}` : ''}, this is DoLearnn. You asked to hear from us. You can start practising for free here: https://www.dolearnn.com/register`;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <SheetHeader className="space-y-1 p-5 pr-12 text-left sm:p-6 sm:pr-12">
          <SheetTitle className="break-words font-display text-xl font-bold">{lead.name || lead.email}</SheetTitle>
          <SheetDescription>
            Not signed up yet. Left their email on {(lead.leadSources ?? []).map((source) => SOURCES[source]).join(' and ') || 'the website'}{' '}
            {timeAgo(lead.lastSeen).toLowerCase()}.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-6 px-5 pb-6 sm:px-6">
          <div className="flex flex-wrap gap-2">
            {lead.phone && (
              <Button asChild className="h-11 rounded-2xl px-5 max-sm:flex-1">
                <a href={`https://wa.me/${whatsappNumber(lead.phone)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4" aria-hidden /> WhatsApp
                </a>
              </Button>
            )}
            <Button asChild variant={lead.phone ? 'outline' : 'default'} className="h-11 rounded-2xl px-5 max-sm:flex-1">
              <a href={`mailto:${lead.email}?subject=${encodeURIComponent('Start practising on DoLearnn')}&body=${encodeURIComponent(text)}`}>
                <Mail className="mr-2 h-4 w-4" aria-hidden /> Email
              </a>
            </Button>
          </div>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-gray-500 dark:text-muted-foreground">Email</dt>
              <dd className="break-words text-gray-900 dark:text-foreground">{lead.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500 dark:text-muted-foreground">Phone</dt>
              <dd className="text-gray-900 dark:text-foreground">{lead.phone ?? 'Not given'}</dd>
            </div>
          </dl>
          <fieldset disabled={save.isPending}>
            <legend className="text-sm font-semibold text-gray-950 dark:text-foreground">How far have you got with them?</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={status === option}
                  onClick={() => status !== option && save.mutate(option)}
                  className={cn(
                    'h-11 rounded-2xl border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    status === option ? selectedPill : idlePill,
                  )}
                >
                  {LEAD_STATUS_LABELS[option]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-5 text-gray-500 dark:text-muted-foreground" aria-live="polite">
              {save.isError ? 'That did not save. Please try again.' : 'Archived people leave the list and get no group messages.'}
            </p>
          </fieldset>
        </div>
      </SheetContent>
    </Sheet>
  );
}

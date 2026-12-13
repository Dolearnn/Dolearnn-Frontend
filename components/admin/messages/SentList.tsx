'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { sheetContent } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import { cancelMessage, getMessage, listMessages, markWhatsappSent, messageKeys, type Broadcast, type BroadcastPerson } from '@/lib/api/messages';
import { cn } from '@/lib/utils';
import { ResultsRow, card, channelNames, lagosTime } from './parts';

const isDue = (message: Broadcast) => message.status === 'SCHEDULED' && Date.parse(message.scheduledAt) <= Date.now();
const isMoving = (message: Broadcast) => message.status === 'SENDING' || isDue(message);

function statusLine(message: Broadcast) {
  if (message.status === 'CANCELLED') return 'Cancelled';
  if (isMoving(message)) return 'Going out now';
  if (message.status === 'SCHEDULED') return `Goes out ${lagosTime(message.scheduledAt)}`;
  return `Sent ${lagosTime(message.scheduledAt)}`;
}

/** Everything admins have sent or scheduled, with what came of it. */
export default function SentList() {
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: messageKeys.list,
    queryFn: listMessages,
    staleTime: 30_000,
    // Follow a message while it is going out.
    refetchInterval: (state) => (state.state.data?.some(isMoving) ? 4_000 : false),
  });

  return (
    <section className={cn(card, 'overflow-hidden')} aria-labelledby="sent-title">
      <div className="p-4 sm:px-6">
        <h2 id="sent-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
          Sent and scheduled
        </h2>
        <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
          “Did it” means they did what the button asked within 2 days, for example finished a quiz or paid for Pro.
        </p>
      </div>
      {query.isLoading ? (
        <div className="space-y-2 px-4 pb-4 sm:px-6">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      ) : !query.data ? (
        <p className="px-4 pb-4 text-sm text-red-700 dark:text-red-300 sm:px-6">This list could not load. Refresh to try again.</p>
      ) : query.data.length === 0 ? (
        <p className="border-t border-gray-100 px-4 py-5 text-sm text-gray-600 dark:border-border dark:text-muted-foreground sm:px-6">
          Messages you send will show here.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
          {query.data.map((message) => (
            <li key={message.id}>
              <button
                type="button"
                onClick={() => setOpenId(message.id)}
                className="flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none dark:hover:bg-white/5 dark:focus-visible:bg-white/5 sm:px-6"
              >
                <div className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-6">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-gray-950 dark:text-foreground">{message.title}</p>
                    <p className="text-sm text-gray-600 dark:text-muted-foreground">
                      {message.audienceLabel} · {statusLine(message)}
                    </p>
                  </div>
                  {(message.status === 'SENT' || message.status === 'SENDING') && (
                    <ResultsRow results={message.results} className="mt-2 lg:mt-0 lg:w-80" />
                  )}
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {openId && <MessageDialog id={openId} onClose={() => setOpenId(null)} />}
    </section>
  );
}

function MessageDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: messageKeys.detail(id),
    queryFn: () => getMessage(id),
    refetchInterval: (state) => (state.state.data && isMoving(state.state.data) ? 3_000 : false),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: messageKeys.all });
  const cancel = useMutation({
    mutationFn: () => cancelMessage(id),
    onSuccess: async () => {
      await refresh();
      toast({ title: 'Cancelled', description: 'It will not be sent.' });
      onClose();
    },
    onError: (error) => {
      void refresh();
      toast({ title: 'Not cancelled', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
    },
  });
  const whatsapp = useMutation({ mutationFn: (sendId: string) => markWhatsappSent(id, sendId), onSettled: refresh });
  const message = query.data;
  const toOpen = message?.people.filter((person) => person.whatsappUrl && !person.whatsappAt).length ?? 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[85vh] max-w-lg overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>{message?.title ?? 'Message'}</DialogTitle>
          <DialogDescription>
            {message
              ? `${message.audienceLabel} · ${channelNames(message.channels)} · ${statusLine(message)}${message.by ? ` · by ${message.by}` : ''}`
              : 'Loading'}
          </DialogDescription>
        </DialogHeader>
        {query.isLoading ? (
          <Skeleton className="h-40 rounded-2xl" />
        ) : !message ? (
          <p className="text-sm text-red-700 dark:text-red-300">This message could not load. Close it and try again.</p>
        ) : (
          <div className="min-w-0 space-y-4">
            <div className="rounded-2xl bg-gray-100 p-4 text-sm leading-6 dark:bg-white/5">
              <p className="whitespace-pre-line break-words text-gray-800 dark:text-foreground/90">{message.body}</p>
              <p className="mt-2 text-gray-600 dark:text-muted-foreground">
                Button: {message.cta} (opens {message.destinationLabel})
              </p>
            </div>
            {message.status === 'SCHEDULED' && !isDue(message) && (
              <Button variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate()} className="h-11 w-full rounded-2xl">
                {cancel.isPending ? 'Cancelling…' : 'Cancel this message'}
              </Button>
            )}
            {message.people.length > 0 && (
              <>
                <ResultsRow results={message.results} />
                {toOpen > 0 && (
                  <p className="text-sm font-medium text-gray-950 dark:text-foreground" role="status">
                    {toOpen} still to send on WhatsApp
                  </p>
                )}
                <ul className="divide-y divide-gray-100 dark:divide-border">
                  {message.people.map((person) => (
                    <li key={person.id} className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-950 dark:text-foreground">{person.name}</p>
                        <p className="text-sm text-gray-600 dark:text-muted-foreground">{personLine(person)}</p>
                      </div>
                      {person.whatsappUrl && (
                        <Button asChild variant={person.whatsappAt ? 'ghost' : 'outline'} className="h-11 shrink-0 rounded-2xl px-4">
                          <a href={person.whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => whatsapp.mutate(person.id)}>
                            {person.whatsappAt ? 'Open again' : 'WhatsApp'}
                            <span className="sr-only"> {person.name}</span>
                          </a>
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function personLine(person: BroadcastPerson) {
  if (person.acted) return 'Did it';
  if (person.clicked) return 'Tapped the button';
  if (person.opened) return 'Opened it';
  const ways = [person.inApp && 'in the app', person.emailed && 'by email', person.whatsappAt && 'on WhatsApp'].filter(Boolean);
  if (ways.length > 0) return `Sent ${ways.join(' and ')}`;
  return person.emailFailed ? 'The email could not be sent' : 'Not sent yet';
}

'use client';

import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { sheetContent } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import { getAutoMessages, messageKeys, saveAutoMessage, testAutoMessage, type AutoMessage, type Wording } from '@/lib/api/messages';
import { cn } from '@/lib/utils';
import { DetailButtons, PhonePreview, ResultsRow, card, channelNames, fillSample } from './parts';

/** The messages that go out by themselves: on or off, the words, and the last 30 days. */
export default function AutoList() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AutoMessage | null>(null);
  const query = useQuery({ queryKey: messageKeys.auto, queryFn: getAutoMessages, staleTime: 30_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: messageKeys.auto });
  const turn = useMutation({
    mutationFn: ({ message, enabled }: { message: AutoMessage; enabled: boolean }) => saveAutoMessage(message.kind, { enabled }),
    onSuccess: async (_result, { message, enabled }) => {
      await refresh();
      toast({ title: `${message.name} is ${enabled ? 'on' : 'off'}` });
    },
    onError: (error) => {
      void refresh();
      toast({ title: 'Not changed', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
    },
  });

  if (query.isLoading) return <Skeleton className="h-96 rounded-3xl" />;
  if (!query.data) {
    return <p className={cn(card, 'p-5 text-sm text-red-700 dark:text-red-300')}>This list could not load. Refresh to try again.</p>;
  }
  return (
    <div className="space-y-4">
      {!query.data.emailsOn && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          Automatic reminder emails are switched off on the server, so reminders only show in the app.
        </p>
      )}
      <section className={cn(card, 'overflow-hidden')} aria-labelledby="auto-title">
        <div className="p-4 sm:px-6">
          <h2 id="auto-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
            Automatic messages
          </h2>
          <p className="mt-0.5 text-sm leading-5 text-gray-500 dark:text-muted-foreground">
            Results are for the last 30 days. A student gets at most one reminder a day, and none between 9 pm and 7 am. Class messages and the
            welcome come on top.
          </p>
        </div>
        <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
          {query.data.messages.map((message) => {
            const changing = turn.isPending && turn.variables.message.kind === message.kind;
            const on = changing ? turn.variables.enabled : message.enabled;
            return (
              <li key={message.kind} className="px-4 py-4 sm:px-6">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-950 dark:text-foreground">
                      {message.name}
                      {message.edited && <span className="font-normal text-gray-500 dark:text-muted-foreground"> · your wording</span>}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-muted-foreground">
                      {message.when} · {channelNames(message.channels)}
                    </p>
                  </div>
                  <label className="-my-2 flex h-11 shrink-0 cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-foreground">
                    <span aria-hidden>{on ? 'On' : 'Off'}</span>
                    <Switch
                      checked={on}
                      disabled={turn.isPending}
                      onCheckedChange={(enabled) => turn.mutate({ message, enabled })}
                      aria-label={message.name}
                    />
                  </label>
                </div>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <ResultsRow results={message.results} actedLabel={message.acted} className="flex-1 items-end lg:max-w-xl" />
                  {!message.fixed && (
                    <Button variant="outline" onClick={() => setEditing(message)} className="h-10 shrink-0 rounded-full px-4">
                      Edit<span className="sr-only"> {message.name}</span>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {editing && <WordingDialog message={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function WordingDialog({ message, onClose }: { message: AutoMessage; onClose: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [words, setWords] = useState<Wording>(message.wording);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const edit = (change: Partial<Wording>) => setWords((current) => ({ ...current, ...change }));
  const complete = Boolean(words.title.trim() && words.body.trim() && words.cta.trim());

  const save = useMutation({
    mutationFn: (wording: Wording | null) => saveAutoMessage(message.kind, { wording }),
    onSuccess: async (_result, wording) => {
      await queryClient.invalidateQueries({ queryKey: messageKeys.auto });
      toast({ title: wording ? 'Saved' : 'Back to the original words' });
      onClose();
    },
  });
  const test = useMutation({ mutationFn: () => testAutoMessage(message.kind, words) });
  const problem = save.error ?? test.error;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[85vh] max-w-lg overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>{message.name}</DialogTitle>
          <DialogDescription>{message.when}</DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            test.reset();
            save.mutate(words);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="auto-title-input">Title</Label>
            <Input id="auto-title-input" value={words.title} maxLength={80} onChange={(event) => edit({ title: event.target.value })} className="h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-body">Message</Label>
            <Textarea id="auto-body" ref={bodyRef} rows={3} value={words.body} maxLength={500} onChange={(event) => edit({ body: event.target.value })} />
            <DetailButtons details={Object.keys(message.sample)} inputRef={bodyRef} onInsert={(body) => edit({ body })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-cta">Button</Label>
            <Input id="auto-cta" value={words.cta} maxLength={24} onChange={(event) => edit({ cta: event.target.value })} className="h-11" />
          </div>
          <PhonePreview
            title={fillSample(words.title, message.sample)}
            body={fillSample(words.body, message.sample)}
            cta={words.cta}
            note="With a made-up student"
          />
          {problem && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {problem instanceof Error ? problem.message : 'That did not work. Please try again.'}
            </p>
          )}
          {test.isSuccess && (
            <p role="status" className="text-sm text-gray-700 dark:text-foreground/90">
              Test sent to {test.data.to}.
            </p>
          )}
          <Button type="submit" disabled={!complete || save.isPending} className="h-12 w-full rounded-2xl">
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!complete || test.isPending}
              onClick={() => {
                save.reset();
                test.mutate();
              }}
              className="h-11 rounded-2xl px-4"
            >
              {test.isPending ? 'Sending…' : 'Email me a test'}
            </Button>
            {message.edited && (
              <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)} className="h-11 rounded-2xl px-4">
                Use the original words
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, ExternalLink, Link2, MessageSquarePlus, Send, Trash2, UserRound } from 'lucide-react';
import { askAnalyst, deleteConversation, getAnalyst, getConversation, type ChatMessage } from '@/lib/api/admissions';
import { Button, ButtonLink, Card, ErrorState, LoadingCards, Notice, Select } from '@/components/admissions/ui';
import { errorMessage, formatDate } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const starters = [
  'Which courses am I eligible for with my results?',
  'What is the cut-off trend for the courses I saved?',
  'How is the aggregate calculated at the institutions I saved?',
  'What should I do if I am not eligible for my first-choice course?',
];

export default function AnalystPage() {
  return (
    <Suspense fallback={<LoadingCards count={2} />}>
      <Analyst />
    </Suspense>
  );
}

function Analyst() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [conversationId, setConversationId] = useState<string | null>(params.get('c'));
  const [draft, setDraft] = useState(params.get('ask') ?? '');
  const [pending, setPending] = useState<ChatMessage | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const overview = useQuery({ queryKey: ['adm', 'analyst'], queryFn: getAnalyst });
  const conversation = useQuery({ queryKey: ['adm', 'analyst', 'conversation', conversationId], queryFn: () => getConversation(conversationId!), enabled: Boolean(conversationId) });
  const messages: ChatMessage[] = [...(conversationId ? conversation.data?.messages ?? [] : []), ...(pending ? [pending] : [])];

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const ask = useMutation({
    mutationFn: (message: string) => askAnalyst({ conversationId: conversationId ?? undefined, message }),
    onMutate: (message) => {
      setPending({ id: 'pending', role: 'USER', content: message, sources: [], actions: [], createdAt: new Date().toISOString() });
      setDraft('');
    },
    onSuccess: async (result) => {
      setConversationId(result.conversationId);
      await queryClient.invalidateQueries({ queryKey: ['adm', 'analyst'] });
      setPending(null);
      router.replace(`/admissions/dashboard/analyst?c=${result.conversationId}`, { scroll: false });
    },
    onError: (error, message) => {
      setPending(null);
      setDraft(message);
      toast({ title: errorMessage(error), variant: 'destructive' });
    },
  });
  const remove = useMutation({
    mutationFn: deleteConversation,
    onSuccess: () => {
      setConversationId(null);
      router.replace('/admissions/dashboard/analyst', { scroll: false });
      queryClient.invalidateQueries({ queryKey: ['adm', 'analyst'] });
    },
  });

  if (overview.isLoading) return <LoadingCards count={2} />;
  if (overview.isError || !overview.data) return <ErrorState message={errorMessage(overview.error)} onRetry={() => overview.refetch()} />;
  const { usage, conversations } = overview.data;
  const outOfQuestions = usage.remaining !== null && usage.remaining <= 0;
  const send = (text: string) => {
    const message = text.trim();
    if (!message || ask.isPending || outOfQuestions || !usage.enabled) return;
    ask.mutate(message);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="space-y-3">
        <Button variant="secondary" block onClick={() => { setConversationId(null); router.replace('/admissions/dashboard/analyst', { scroll: false }); }}>
          <MessageSquarePlus className="h-4 w-4" aria-hidden /> New conversation
        </Button>
        {conversations.length > 0 && (
          <>
            <Select className="lg:hidden" aria-label="Past conversations" value={conversationId ?? ''} onChange={(event) => setConversationId(event.target.value || null)}>
              <option value="">Past conversations</option>
              {conversations.map((item) => (
                <option key={item.id} value={item.id}>{item.title}</option>
              ))}
            </Select>
            <ul className="hidden space-y-1 lg:block">
              {conversations.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setConversationId(item.id)}
                    className={cn('w-full rounded-2xl px-3 py-2.5 text-left text-sm transition', conversationId === item.id ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand' : 'hover:bg-white dark:hover:bg-card')}
                  >
                    <span className="block truncate font-medium">{item.title}</span>
                    <span className="block text-xs opacity-70">{formatDate(item.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="text-xs text-gray-500 dark:text-muted-foreground">
          {usage.limit === null ? 'No daily limit on your account.' : `${usage.remaining} of ${usage.limit} questions left today${usage.plan === 'FREE' ? ' on the free plan' : ''}.`}
        </p>
      </aside>

      <Card className="flex min-h-[60vh] flex-col p-0 sm:p-0">
        <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3 dark:border-border">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent2-100 text-brand dark:bg-accent2-500/20 dark:text-accent2-300">
              <Bot className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-gray-950 dark:text-foreground">{conversationId ? conversation.data?.title ?? 'Conversation' : 'Admissions analyst'}</p>
              <p className="text-xs text-gray-500">Answers only from DoLearnn records, with sources</p>
            </div>
          </div>
          {conversationId && (
            <Button variant="ghost" aria-label="Delete conversation" loading={remove.isPending} onClick={() => confirm('Delete this conversation?') && remove.mutate(conversationId)}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {!usage.enabled && <Notice tone="warning" title="The analyst is switched off">It is not available right now. You can still use the eligibility checker and recommendations.</Notice>}
          {messages.length === 0 && usage.enabled && (
            <div className="space-y-3">
              <p className="text-sm text-gray-600 dark:text-muted-foreground">
                Ask about requirements, cut-offs, aggregates or your options. The analyst looks things up in our records and your saved results, and says when it does not know.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {starters.map((text) => (
                  <button key={text} type="button" onClick={() => send(text)} disabled={outOfQuestions} className="min-h-[48px] rounded-2xl border border-gray-200 px-3.5 py-2.5 text-left text-sm text-gray-800 transition hover:border-brand/40 disabled:opacity-50 dark:border-border dark:text-foreground">
                    {text}
                  </button>
                ))}
              </div>
            </div>
          )}
          {conversation.isLoading && conversationId && <LoadingCards count={1} />}
          {messages.map((message) => (
            <Message key={message.id} message={message} />
          ))}
          {ask.isPending && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Bot className="h-4 w-4 animate-pulse" aria-hidden /> Looking it up…
            </div>
          )}
          <div ref={bottom} />
        </div>

        <form
          className="border-t border-gray-100 p-3 dark:border-border"
          onSubmit={(event) => {
            event.preventDefault();
            send(draft);
          }}
        >
          {outOfQuestions && (
            <Notice tone="warning" className="mb-2">
              You have used today&apos;s questions. {usage.plan === 'FREE' ? <Link href="/student/plan" className="font-semibold underline">Upgrade to Pro</Link> : 'Come back tomorrow.'}
            </Notice>
          )}
          <div className="flex items-end gap-2">
            <label htmlFor="analyst-input" className="sr-only">Your question</label>
            <textarea
              id="analyst-input"
              rows={1}
              value={draft}
              maxLength={2000}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  send(draft);
                }
              }}
              placeholder="Ask about admissions…"
              disabled={!usage.enabled || outOfQuestions}
              className="max-h-40 min-h-[48px] flex-1 resize-none rounded-2xl border border-gray-300 bg-white px-3.5 py-3 text-base text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-border dark:bg-background dark:text-foreground sm:text-sm"
            />
            <Button type="submit" className="h-12 w-12 flex-none px-0" aria-label="Send" disabled={!draft.trim() || !usage.enabled || outOfQuestions} loading={ask.isPending}>
              {!ask.isPending && <Send className="h-5 w-5" aria-hidden />}
            </Button>
          </div>
          <p className="mt-2 text-xs text-gray-500">The analyst can make mistakes. Check important details on the institution&apos;s official portal.</p>
        </form>
      </Card>
    </div>
  );
}

function Message({ message }: { message: ChatMessage }) {
  const mine = message.role === 'USER';
  return (
    <div className={cn('flex gap-2', mine && 'flex-row-reverse')}>
      <span className={cn('flex h-8 w-8 flex-none items-center justify-center rounded-xl', mine ? 'bg-brand text-white' : 'bg-accent2-100 text-brand dark:bg-accent2-500/20 dark:text-accent2-300')}>
        {mine ? <UserRound className="h-4 w-4" aria-hidden /> : <Bot className="h-4 w-4" aria-hidden />}
      </span>
      <div className={cn('max-w-[85%] rounded-3xl px-4 py-3 text-sm', mine ? 'bg-brand text-white' : 'bg-gray-50 text-gray-900 dark:bg-muted/50 dark:text-foreground')}>
        <p className="whitespace-pre-line">{message.content}</p>
        {message.sources.length > 0 && (
          <div className="mt-3 border-t border-gray-200 pt-2 dark:border-border">
            <p className="text-xs font-semibold text-gray-500">Sources</p>
            <ul className="mt-1 space-y-1">
              {message.sources.map((source) => (
                <li key={`${source.kind}-${source.url}`}>
                  {source.kind === 'official' ? (
                    <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[32px] items-center gap-1 text-xs font-medium text-brand hover:underline dark:text-accent2-300">
                      <ExternalLink className="h-3 w-3" aria-hidden /> {source.title}
                    </a>
                  ) : (
                    <Link href={source.url} className="inline-flex min-h-[32px] items-center gap-1 text-xs font-medium text-brand hover:underline dark:text-accent2-300">
                      <Link2 className="h-3 w-3" aria-hidden /> {source.title}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {message.actions.length > 0 && (
          <div className="mt-3 space-y-2">
            {message.actions.map((action, index) => (
              <div key={index} className="rounded-2xl bg-white p-3 dark:bg-card">
                <p className="text-xs text-gray-600 dark:text-muted-foreground">{action.reason}</p>
                <ButtonLink href={`/admissions/consult?topic=${encodeURIComponent(action.categorySlug)}`} variant="smallPrimary" className="mt-2">
                  Find an adviser
                </ButtonLink>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

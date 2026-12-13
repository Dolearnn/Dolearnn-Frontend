'use client';

import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { idlePill, selectedPill } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import {
  findStudents,
  getMessageOptions,
  messageKeys,
  previewMessage,
  sendMessage,
  testMessage,
  type Audience,
  type Band,
  type Channel,
  type Draft,
  type Preview,
  type StudentHit,
} from '@/lib/api/messages';
import { cn } from '@/lib/utils';
import ConfirmSend from './ConfirmSend';
import StudentPicker from './StudentPicker';
import { CHANNELS, DetailButtons, PhonePreview, Segments, card } from './parts';
import { BLANK, BY_LEVEL, TEMPLATES, type Template } from './templates';
import { people, useSettled } from './use-settled';

const ANY_CLASS = 'any';
const BANDS: ReadonlyArray<readonly [Band, string]> = [
  ['struggling', 'Struggling (under 40%)'],
  ['average', 'Average (40 to 74%)'],
  ['strong', 'Strong (75% and up)'],
];
const STAGES = [
  [ANY_CLASS, 'Any class'],
  ['SS2', 'SS2'],
  ['SS3', 'SS3'],
  ['RECENT_SCHOOL_LEAVER', 'School leavers'],
] as const;

/** Who, how, what, when, then a confirm that names the number. */
export default function SendForm({ startWith, onSent }: { startWith: string | null; onSent: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const options = useQuery({ queryKey: messageKeys.options, queryFn: getMessageOptions, staleTime: 60_000 });

  const [who, setWho] = useState<'group' | 'student'>(startWith ? 'student' : 'group');
  const [group, setGroup] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentHit | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [band, setBand] = useState<Band>('average');
  const [stage, setStage] = useState<string>(ANY_CLASS);
  const [channels, setChannels] = useState<Channel[]>(['in_app', 'email']);
  const [message, setMessage] = useState<Template>(BLANK);
  const [timing, setTiming] = useState<'now' | 'later'>('now');
  const [later, setLater] = useState('');
  const [confirming, setConfirming] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // Words the admin typed are never replaced by a group's ready message.
  const touched = useRef(false);

  // Opened from a student elsewhere in the dashboard (?to=<id>).
  const linked = useQuery({
    queryKey: messageKeys.students(startWith ?? ''),
    queryFn: () => findStudents(startWith!),
    enabled: Boolean(startWith),
  });
  useEffect(() => {
    const found = linked.data?.find((hit) => hit.id === startWith);
    if (found) setStudent(found);
  }, [linked.data, startWith]);

  const chooseGroup = (next: string) => {
    setGroup(next);
    const template = TEMPLATES[next] ?? BLANK;
    if (!touched.current) setMessage(template);
    setChannels(template.channels ?? ['in_app', 'email']);
  };
  const edit = (change: Partial<Template>) => {
    touched.current = true;
    setMessage((current) => ({ ...current, ...change }));
  };

  let audience: Audience | null = null;
  if (who === 'student') audience = student ? { type: 'student', userId: student.id } : null;
  else if (group === BY_LEVEL) {
    audience = subjectId ? { type: 'band', subjectId, band, ...(stage === ANY_CLASS ? {} : { stage }) } : null;
  } else if (group) audience = { type: 'group', group };
  const toLeads = who === 'group' && group === 'leads';

  const destinations = (options.data?.destinations ?? []).filter(({ key }) =>
    toLeads ? key === 'register' || key === 'daily' : key !== 'register',
  );
  const destination = destinations.some(({ key }) => key === message.destination) ? message.destination : '';

  const draft: Draft | null =
    audience && destination && channels.length > 0 && message.title.trim() && message.body.trim() && message.cta.trim()
      ? { audience, channels, title: message.title, body: message.body, cta: message.cta, destination }
      : null;
  // The box shows Nigerian time, wherever the admin is.
  const sendAt = timing === 'later' && later ? new Date(`${later}:00+01:00`).toISOString() : null;

  const wanted = draft ? { ...draft, sendAt } : null;
  const request = useSettled(wanted, 400);
  const preview = useQuery({
    queryKey: messageKeys.preview(request),
    queryFn: () => previewMessage(request!),
    enabled: Boolean(request),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 15_000,
  });
  const upToDate = JSON.stringify(request) === JSON.stringify(wanted) && !preview.isFetching;
  const counted = draft && preview.data && !preview.isError ? preview.data : null;

  const test = useMutation({
    mutationFn: () => testMessage(draft!),
    onSuccess: ({ to }) => toast({ title: 'Test sent', description: `Check ${to}.` }),
    onError: (error) =>
      toast({ title: 'Test not sent', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }),
  });

  const send = useMutation({
    mutationFn: (confirmLargeGroup: boolean) => sendMessage({ ...draft!, sendAt, confirmLargeGroup }),
    onSuccess: async () => {
      setConfirming(false);
      toast({
        title: sendAt ? 'Scheduled' : 'On its way',
        description: channels.includes('whatsapp') && !sendAt ? 'Open the message below to send the WhatsApp ones.' : undefined,
      });
      touched.current = false;
      setGroup(null);
      setStudent(null);
      setMessage(BLANK);
      setTiming('now');
      setLater('');
      await queryClient.invalidateQueries({ queryKey: messageKeys.all });
      onSent();
    },
    onError: (error) => {
      setConfirming(false);
      void preview.refetch();
      toast({ title: 'Not sent', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
    },
  });

  if (options.isLoading) return <Skeleton className="h-96 rounded-3xl" />;
  if (!options.data) {
    return (
      <div className={cn(card, 'p-5 text-sm text-red-700 dark:text-red-300')}>
        <p>This page could not load.</p>
        <button type="button" onClick={() => options.refetch()} className="mt-1 min-h-[44px] font-semibold underline">
          {options.isFetching ? 'Trying again…' : 'Try again'}
        </button>
      </div>
    );
  }

  const { groups, subjects, details, emailReady } = options.data;
  const timeMissing = timing === 'later' && !sendAt;
  const tooLateToday = timing === 'now' && Boolean(counted?.quietNow);
  const canSend = Boolean(counted && counted.count > 0 && upToDate && !timeMissing && !tooLateToday);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <form
        className={cn(card, 'divide-y divide-gray-100 dark:divide-border')}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSend) setConfirming(true);
        }}
      >
        <Step title="Who gets it">
          <Segments
            label="Who gets it"
            options={[['group', 'A group'], ['student', 'One student']] as const}
            value={who}
            onChange={setWho}
          />
          {who === 'student' ? (
            <StudentPicker student={student} onChange={setStudent} />
          ) : (
            <>
              <div role="radiogroup" aria-label="Group" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[...groups, { group: BY_LEVEL, name: 'By level in a subject', count: null }].map((option) => (
                  <button
                    key={option.group}
                    type="button"
                    role="radio"
                    aria-checked={group === option.group}
                    onClick={() => chooseGroup(option.group)}
                    className={cn(
                      'flex min-h-[48px] items-center justify-between gap-3 rounded-2xl border px-4 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      group === option.group ? selectedPill : idlePill,
                    )}
                  >
                    {option.name}
                    {option.count !== null && <span className="font-display font-bold tabular-nums">{option.count.toLocaleString('en-NG')}</span>}
                  </button>
                ))}
              </div>
              {group === BY_LEVEL && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <Pick label="Subject" value={subjectId} onChange={setSubjectId} options={subjects.map(({ id, name }) => [id, name] as const)} />
                  <Pick label="Level" value={band} onChange={(next) => setBand(next as Band)} options={BANDS} />
                  <Pick label="Class" value={stage} onChange={setStage} options={STAGES} />
                </div>
              )}
            </>
          )}
        </Step>

        <Step title="How it is sent">
          <div className="flex flex-wrap gap-2" role="group" aria-label="How it is sent">
            {(Object.keys(CHANNELS) as Channel[]).map((channel) => {
              const { label, icon: Icon } = CHANNELS[channel];
              const on = channels.includes(channel);
              return (
                <button
                  key={channel}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChannels(on ? channels.filter((item) => item !== channel) : [...channels, channel])}
                  className={cn(
                    'inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? selectedPill : idlePill,
                  )}
                >
                  {on ? <Check className="h-4 w-4" aria-hidden /> : <Icon className="h-4 w-4" aria-hidden />}
                  {label}
                </button>
              );
            })}
          </div>
          {channels.includes('whatsapp') && (
            <Hint>WhatsApp is sent by hand: after you press send, you get a ready message to open for each person with a number.</Hint>
          )}
          {channels.includes('email') && !emailReady && <Hint warn>Email is not set up on this server, so no emails will go out.</Hint>}
          {group === 'locked_out' && who === 'group' && !channels.includes('email') && !channels.includes('whatsapp') && (
            <Hint warn>Locked-out students cannot see messages in the app. Add email or WhatsApp.</Hint>
          )}
        </Step>

        <Step title="The message">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="message-title">Title</Label>
              <Input id="message-title" value={message.title} maxLength={80} onChange={(event) => edit({ title: event.target.value })} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="message-body">Message</Label>
              <Textarea id="message-body" ref={bodyRef} value={message.body} maxLength={500} rows={4} onChange={(event) => edit({ body: event.target.value })} />
              <DetailButtons details={toLeads ? ['first_name'] : details} inputRef={bodyRef} onInsert={(body) => edit({ body })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="message-cta">Button</Label>
                <Input id="message-cta" value={message.cta} maxLength={24} onChange={(event) => edit({ cta: event.target.value })} className="h-11" />
              </div>
              <Pick
                label="The button opens"
                value={destination}
                onChange={(next) => edit({ destination: next })}
                options={destinations.map(({ key, label }) => [key, label] as const)}
              />
            </div>
          </div>
        </Step>

        <Step title="When">
          <Segments label="When" options={[['now', 'Now'], ['later', 'Schedule']] as const} value={timing} onChange={setTiming} />
          {timing === 'later' && (
            <div className="mt-3 space-y-1.5">
              <Label htmlFor="message-time">Day and time (Nigerian time)</Label>
              <Input id="message-time" type="datetime-local" value={later} onChange={(event) => setLater(event.target.value)} className="h-11 sm:max-w-xs" />
              <Hint>Between 7 am and 9 pm. The group is worked out again when it goes.</Hint>
            </div>
          )}
        </Step>

        <div className="space-y-3 p-4 sm:p-6">
          <div aria-live="polite" className="text-sm">
            {draft && preview.isError ? (
              <p className="text-red-700 dark:text-red-300">
                {preview.error instanceof Error ? preview.error.message : 'This message could not be checked.'}
              </p>
            ) : counted ? (
              <Reach preview={counted} channels={channels} />
            ) : (
              <p className="text-gray-500 dark:text-muted-foreground">Choose who gets it and write the message to see how many it reaches.</p>
            )}
            {tooLateToday && (
              <p className="mt-1 font-medium text-amber-800 dark:text-amber-300">Nothing goes out between 9 pm and 7 am. Schedule it for the morning.</p>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" disabled={!canSend} className="h-12 rounded-2xl px-6">
              {timing === 'later' ? 'Schedule' : 'Send'}
              {counted && counted.count > 0 ? ` ${timing === 'later' ? 'for' : 'to'} ${people(counted.count)}` : ''}
            </Button>
            <Button type="button" variant="ghost" disabled={!draft || test.isPending} onClick={() => test.mutate()} className="h-12 rounded-2xl px-6">
              {test.isPending ? 'Sending…' : 'Email me a test'}
            </Button>
          </div>
        </div>
      </form>

      <div className="lg:sticky lg:top-20">
        <h2 className="mb-3 text-center text-sm font-semibold text-gray-950 dark:text-foreground">How it looks on a phone</h2>
        <PhonePreview
          title={counted?.sample?.title ?? message.title}
          body={counted?.sample?.body ?? message.body}
          cta={message.cta}
          note={counted?.sample ? `As ${counted.sample.to} will see it` : undefined}
        />
      </div>

      {confirming && counted && (
        <ConfirmSend
          count={counted.count}
          needsNumber={counted.largeGroup}
          sendAt={sendAt}
          title={counted.sample?.title ?? message.title}
          pending={send.isPending}
          onClose={() => setConfirming(false)}
          onConfirm={() => send.mutate(counted.largeGroup)}
        />
      )}
    </div>
  );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="p-4 sm:p-6">
      <h2 className="mb-3 font-display text-lg font-bold text-gray-950 dark:text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Hint({ warn = false, children }: { warn?: boolean; children: React.ReactNode }) {
  return (
    <p className={cn('mt-2 text-sm leading-5', warn ? 'text-amber-800 dark:text-amber-300' : 'text-gray-500 dark:text-muted-foreground')}>{children}</p>
  );
}

function Pick({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  options: ReadonlyArray<readonly [string, string]>;
}) {
  const id = `pick-${label.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-11">
          <SelectValue placeholder="Choose" />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** How many it reaches each way, and why anyone is left out. */
function Reach({ preview, channels }: { preview: Preview; channels: Channel[] }) {
  const { left } = preview;
  const reasons = [
    left.hadToday > 0 && `${people(left.hadToday)} with a message from an admin that day already`,
    left.missingDetail > 0 && `${people(left.missingDetail)} with no value for a detail you used`,
    left.cannotReach > 0 && `${people(left.cannotReach)} who cannot be reached this way`,
  ].filter(Boolean);
  return (
    <>
      <p className="font-medium text-gray-950 dark:text-foreground">
        {preview.count === 0 ? 'Nobody would get this right now.' : `Reaches ${people(preview.count)}`}
        {preview.count > 0 && (
          <span className="font-normal text-gray-600 dark:text-muted-foreground">
            {' '}
            · {channels.map((channel) => `${CHANNELS[channel].label} ${preview.channels[channel]}`).join(' · ')}
          </span>
        )}
      </p>
      {reasons.length > 0 && <p className="mt-0.5 text-gray-600 dark:text-muted-foreground">Left out: {reasons.join('; ')}.</p>}
    </>
  );
}

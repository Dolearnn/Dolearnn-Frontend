'use client';

import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Send } from 'lucide-react';
import ClassRegisterDialog, { adminClassLabel } from '@/components/classes/ClassRegisterDialog';
import PageHeader from '@/components/dashboard/PageHeader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { sheetContent } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import {
  SERIES,
  classKeys,
  deleteClass,
  generateMonth,
  getTimetable,
  lagosMonth,
  publishMonth,
  setCycleStart,
  updateClass,
  type AdminClass,
  type SeriesKey,
  type Timetable,
} from '@/lib/api/classes';
import { cn } from '@/lib/utils';

const selectClass =
  'h-12 w-full rounded-2xl border border-gray-200 bg-white px-3 text-sm text-gray-900 dark:border-border dark:bg-card dark:text-foreground';

function shiftMonth(month: string, by: number) {
  const [year, mon] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

function monthName(month: string) {
  return new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

/** ISO time to the "YYYY-MM-DDTHH:mm" a datetime-local input shows, in Lagos time. */
const toLagosInput = (iso: string) => new Date(new Date(iso).getTime() + 60 * 60 * 1000).toISOString().slice(0, 16);
const fromLagosInput = (value: string) => new Date(`${value}:00+01:00`).toISOString();

function dayHeading(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).replace(':00', '');
}

function useErrorToast() {
  const { toast } = useToast();
  return (title: string) => (error: unknown) =>
    toast({ title, description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' });
}

export default function AdminClassesPage() {
  const [month, setMonth] = useState(lagosMonth);
  const query = useQuery({ queryKey: classKeys.timetable(month), queryFn: () => getTimetable(month), placeholderData: keepPreviousData });
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState<AdminClass | null>(null);
  const [register, setRegister] = useState<AdminClass | null>(null);

  return (
    <div className="space-y-5">
      <PageHeader title="Live classes" description="The monthly timetable on Google Meet: teachers, links, weekly topics, attendance and recordings." />

      <div className="flex items-center justify-between gap-2 rounded-3xl border border-gray-200/80 bg-white p-2 dark:border-border dark:bg-card sm:max-w-sm">
        <Button type="button" variant="ghost" size="icon" className="h-11 w-11 rounded-2xl" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <p className="font-display text-base font-bold text-gray-950 dark:text-foreground" aria-live="polite">
          {monthName(month)}
        </p>
        <Button type="button" variant="ghost" size="icon" className="h-11 w-11 rounded-2xl" onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Next month">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {query.isLoading ? (
        <Skeleton className="h-72 w-full rounded-3xl" />
      ) : query.isError || !query.data ? (
        <p className="rounded-3xl bg-red-50 p-5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">The timetable could not load. Refresh to try again.</p>
      ) : (
        <div className={cn('space-y-5', query.isFetching && 'opacity-60 transition-opacity')}>
          <Overview data={query.data} />
          <MonthActions data={query.data} onGenerate={() => setGenerating(true)} />
          <ClassList data={query.data} onEdit={setEditing} />
        </div>
      )}

      {generating && query.data && <GenerateDialog data={query.data} onClose={() => setGenerating(false)} />}
      {editing && query.data && (
        <EditClassDialog
          liveClass={editing}
          data={query.data}
          onClose={() => setEditing(null)}
          onRegister={() => {
            setRegister(editing);
            setEditing(null);
          }}
        />
      )}
      {register && <ClassRegisterDialog liveClass={register} as="admin" onClose={() => setRegister(null)} />}
    </div>
  );
}

function Overview({ data }: { data: Timetable }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [start, setStart] = useState(data.cycleStartsAt ? toLagosInput(data.cycleStartsAt).slice(0, 10) : '');
  const save = useMutation({
    mutationFn: () => setCycleStart(start || null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      toast({ title: 'Saved', description: start ? 'Learners who pay before this date have their days counted from it.' : 'Start date cleared.' });
    },
    onError: onError('Could not save the start date'),
  });
  const { fill } = data;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-5">
        <h2 className="font-display text-base font-bold text-gray-950 dark:text-foreground">First class cycle</h2>
        <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">
          Classes start on this date. Anyone who pays before it has their 30 or 90 days counted from it, so nobody loses days.
        </p>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <Label htmlFor="cycle-start" className="sr-only">
            First class date
          </Label>
          <Input id="cycle-start" type="date" value={start} onChange={(event) => setStart(event.target.value)} className="h-12 flex-1 rounded-2xl" />
          <Button type="submit" disabled={save.isPending} className="h-12 rounded-2xl">
            Save
          </Button>
        </form>
      </section>

      <section className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-5">
        <h2 className="font-display text-base font-bold text-gray-950 dark:text-foreground">Class fill now</h2>
        <p className="mt-0.5 text-sm text-gray-500 dark:text-muted-foreground">{fill.proLearners} {fill.proLearners === 1 ? 'learner' : 'learners'} on Pro. Open a second group when a class passes 25.</p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {(
            [
              ['Science', fill.SCIENCE],
              ['Arts', fill.ARTS],
              ['Commercial', fill.COMMERCIAL],
              ['Maths', fill.MATHS],
              ['English', fill.ENGLISH],
              ['No department', fill.NONE],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-gray-50 p-2 dark:bg-white/5">
              <dt className="text-[11px] text-gray-500 dark:text-muted-foreground">{label}</dt>
              <dd className={cn('font-display text-lg font-bold tabular-nums', value > 25 ? 'text-red-700 dark:text-red-300' : 'text-gray-950 dark:text-foreground')}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

function MonthActions({ data, onGenerate }: { data: Timetable; onGenerate: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const onError = useErrorToast();
  const drafts = data.classes.filter((row) => !row.published).length;
  const missing = data.classes.filter((row) => !row.cancelledAt && (!row.meetLink || !row.teacherId)).length;
  const publish = useMutation({
    mutationFn: () => publishMonth(data.month),
    onSuccess: ({ published }) => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      toast({ title: 'Timetable published', description: `${published} class(es) are now visible to Pro learners.` });
    },
    onError: onError('Could not publish'),
  });

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <h2 className="font-display text-base font-bold text-gray-950 dark:text-foreground">
          {data.classes.length === 0 ? `No classes in ${monthName(data.month)} yet` : `${data.classes.length} classes in ${monthName(data.month)}`}
        </h2>
        <p className="text-sm text-gray-500 dark:text-muted-foreground">
          {data.classes.length === 0
            ? 'Fill the month from the usual pattern, then add the weekly topics and publish.'
            : drafts > 0
              ? `${drafts} draft(s) learners cannot see yet.${missing > 0 ? ` ${missing} still need a teacher or a Meet link.` : ''}`
              : 'Published. Learners see these classes.'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button type="button" variant="outline" onClick={onGenerate} className={cn('h-12 rounded-2xl', drafts === 0 && 'col-span-2')}>
          <Plus className="mr-1.5 h-4 w-4" /> {data.classes.length === 0 ? 'Fill the month' : 'Add missing'}
        </Button>
        {drafts > 0 && (
          <Button type="button" onClick={() => publish.mutate()} disabled={publish.isPending} className="h-12 rounded-2xl">
            <Send className="mr-1.5 h-4 w-4" /> Publish
          </Button>
        )}
      </div>
    </section>
  );
}

function ClassList({ data, onEdit }: { data: Timetable; onEdit: (row: AdminClass) => void }) {
  const days = useMemo(() => {
    const groups = new Map<string, AdminClass[]>();
    for (const row of data.classes) {
      const key = toLagosInput(row.startsAt).slice(0, 10);
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    return [...groups.values()];
  }, [data.classes]);
  if (days.length === 0) return null;

  return (
    <div className="space-y-3">
      {days.map((rows) => (
        <section key={rows[0].startsAt} className="rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card">
          <h3 className="text-sm font-semibold text-gray-500 dark:text-muted-foreground">{dayHeading(rows[0].startsAt)}</h3>
          <ul className="mt-1 divide-y divide-gray-100 dark:divide-white/10">
            {rows.map((row) => {
              const problems = row.cancelledAt ? [] : [!row.teacherId && 'No teacher', !row.meetLink && 'No Meet link'].filter(Boolean);
              return (
                <li key={row.id}>
                  <button type="button" onClick={() => onEdit(row)} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left">
                    <span className="w-14 shrink-0 font-display text-sm font-bold tabular-nums text-gray-950 dark:text-foreground">{clock(row.startsAt)}</span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block truncate text-sm font-semibold text-gray-900 dark:text-foreground', row.cancelledAt && 'line-through')}>
                        {adminClassLabel(row)}
                      </span>
                      <span className="block truncate text-xs leading-5 text-gray-500 dark:text-muted-foreground">
                        {[row.topic ?? 'No topic yet', row.teacherName, row.attended > 0 ? `${row.attended} joined` : null, row.recordingUrl ? 'Recording added' : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {problems.length > 0 && <span className="block text-xs font-semibold text-amber-700 dark:text-amber-300">{problems.join(' · ')}</span>}
                    </span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        row.cancelledAt
                          ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                          : row.published
                            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-muted-foreground',
                      )}
                    >
                      {row.cancelledAt ? 'Cancelled' : row.published ? 'Published' : 'Draft'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function TeacherSelect({ id, value, onChange, data }: { id: string; value: string; onChange: (value: string) => void; data: Timetable }) {
  return (
    <select id={id} className={selectClass} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{data.teachers.length === 0 ? 'No teacher accounts yet' : 'Choose a teacher'}</option>
      {data.teachers.map((teacher) => (
        <option key={teacher.id} value={teacher.id}>
          {teacher.name}
          {teacher.subjects.length ? ` (${teacher.subjects.slice(0, 2).join(', ')})` : ''}
        </option>
      ))}
    </select>
  );
}

function GenerateDialog({ data, onClose }: { data: Timetable; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const onError = useErrorToast();
  const monthNumber = Number(data.month.slice(5, 7));
  const [mockReview, setMockReview] = useState(monthNumber >= 3 && monthNumber <= 7);
  const [series, setSeries] = useState<Partial<Record<SeriesKey, { teacherId: string; meetLink: string }>>>({});
  const set = (key: SeriesKey, field: 'teacherId' | 'meetLink', value: string) =>
    setSeries((current) => ({ ...current, [key]: { teacherId: '', meetLink: '', ...current[key], [field]: value } }));

  const run = useMutation({
    mutationFn: () =>
      generateMonth({
        month: data.month,
        mockReview,
        series: Object.fromEntries(
          Object.entries(series).map(([key, value]) => [key, { teacherId: value.teacherId || undefined, meetLink: value.meetLink.trim() || undefined }]),
        ),
      }),
    onSuccess: ({ added }) => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      toast({ title: `${added} class(es) added`, description: 'They are drafts. Add the weekly topics, then publish.' });
      onClose();
    },
    onError: onError('Could not fill the month'),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[90dvh] max-w-lg overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>Fill {monthName(data.month)}</DialogTitle>
          <DialogDescription>
            Mon 6 pm Maths, Wed 6 pm English, Fri 6 pm one class per department (the subject rotates weekly). Each class keeps one Google Meet link: make a
            recurring meeting in Google Calendar and paste its link. Left blank, the teacher and link carry on from last month.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            run.mutate();
          }}
        >
          <label className="flex min-h-10 items-center gap-3 text-sm font-medium text-gray-900 dark:text-foreground">
            <input type="checkbox" checked={mockReview} onChange={(event) => setMockReview(event.target.checked)} className="h-5 w-5 rounded" />
            Add the Saturday 10 am mock review (exam season)
          </label>
          {SERIES.filter((item) => item.key !== 'MOCK_REVIEW' || mockReview).map((item) => (
            <fieldset key={item.key} className="space-y-2 rounded-2xl bg-gray-50 p-3 dark:bg-white/5">
              <legend className="text-sm font-semibold text-gray-900 dark:text-foreground">{item.label}</legend>
              <Label htmlFor={`teacher-${item.key}`} className="sr-only">
                Teacher for {item.label}
              </Label>
              <TeacherSelect id={`teacher-${item.key}`} value={series[item.key]?.teacherId ?? ''} onChange={(value) => set(item.key, 'teacherId', value)} data={data} />
              <Label htmlFor={`link-${item.key}`} className="sr-only">
                Google Meet link for {item.label}
              </Label>
              <Input
                id={`link-${item.key}`}
                type="url"
                inputMode="url"
                placeholder="https://meet.google.com/abc-defg-hij"
                value={series[item.key]?.meetLink ?? ''}
                onChange={(event) => set(item.key, 'meetLink', event.target.value)}
                className="h-12 rounded-2xl"
              />
            </fieldset>
          ))}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose} className="h-12 rounded-2xl">
              Cancel
            </Button>
            <Button type="submit" disabled={run.isPending} className="h-12 rounded-2xl">
              {run.isPending ? 'Adding…' : 'Add the classes as drafts'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditClassDialog({ liveClass, data, onClose, onRegister }: { liveClass: AdminClass; data: Timetable; onClose: () => void; onRegister: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [subjectName, setSubjectName] = useState(liveClass.subjectName);
  const [topic, setTopic] = useState(liveClass.topic ?? '');
  const [teacherId, setTeacherId] = useState(liveClass.teacherId ?? '');
  const [meetLink, setMeetLink] = useState(liveClass.meetLink ?? '');
  const [startsAt, setStartsAt] = useState(toLagosInput(liveClass.startsAt));
  const [durationMins, setDurationMins] = useState(String(liveClass.durationMins));
  const done = (title: string) => () => {
    void queryClient.invalidateQueries({ queryKey: ['classes'] });
    toast({ title });
    onClose();
  };

  const save = useMutation({
    mutationFn: (cancelled?: boolean) =>
      updateClass(liveClass.id, {
        subjectName: subjectName.trim(),
        topic: topic.trim() || null,
        teacherId: teacherId || null,
        meetLink: meetLink.trim() || null,
        startsAt: fromLagosInput(startsAt),
        durationMins: Number(durationMins) || 60,
        ...(cancelled === undefined ? {} : { cancelled }),
      }),
    onSuccess: done('Class saved'),
    onError: onError('Could not save the class'),
  });
  const remove = useMutation({ mutationFn: () => deleteClass(liveClass.id), onSuccess: done('Class deleted'), onError: onError('Could not delete') });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[90dvh] max-w-lg overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>{adminClassLabel(liveClass)}</DialogTitle>
          <DialogDescription>{liveClass.published ? 'Published: learners see changes straight away.' : 'Draft: learners see it once the month is published.'}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(undefined);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="class-topic">This week&apos;s topic</Label>
            <Input id="class-topic" maxLength={160} placeholder="e.g. Quadratic equations" value={topic} onChange={(event) => setTopic(event.target.value)} className="h-12 rounded-2xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="class-subject">Subject</Label>
            <Input id="class-subject" required minLength={2} maxLength={80} value={subjectName} onChange={(event) => setSubjectName(event.target.value)} className="h-12 rounded-2xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="class-teacher">Teacher</Label>
            <TeacherSelect id="class-teacher" value={teacherId} onChange={setTeacherId} data={data} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="class-link">Google Meet link</Label>
            <Input id="class-link" type="url" inputMode="url" placeholder="https://meet.google.com/abc-defg-hij" value={meetLink} onChange={(event) => setMeetLink(event.target.value)} className="h-12 rounded-2xl" />
          </div>
          <div className="grid grid-cols-[1fr_7rem] gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="class-time">Date and time (Nigeria)</Label>
              <Input id="class-time" type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="h-12 rounded-2xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-length">Minutes</Label>
              <Input id="class-length" inputMode="numeric" value={durationMins} onChange={(event) => setDurationMins(event.target.value.replace(/\D/g, ''))} className="h-12 rounded-2xl" />
            </div>
          </div>
          <Button type="submit" disabled={save.isPending} className="h-12 w-full rounded-2xl">
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={onRegister} className="h-12 rounded-2xl">
              Register and recording
            </Button>
            {liveClass.attended > 0 || liveClass.published ? (
              <Button type="button" variant="outline" onClick={() => save.mutate(!liveClass.cancelledAt)} disabled={save.isPending} className="h-12 rounded-2xl text-red-700 dark:text-red-300">
                {liveClass.cancelledAt ? 'Restore class' : 'Cancel class'}
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => remove.mutate()} disabled={remove.isPending} className="h-12 rounded-2xl text-red-700 dark:text-red-300">
                Delete draft
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

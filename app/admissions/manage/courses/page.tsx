'use client';

import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BookOpen, Pencil, Plus, Search } from 'lucide-react';
import { getMeta, manage, type Loose } from '@/lib/api/admissions';
import { useCan } from '@/components/admissions/auth';
import { DeleteButton, Pager, numberOrNull, splitLines, textOrNull, useAdmWrite } from '@/components/admissions/manage-kit';
import { Button, EmptyState, ErrorState, Field, Input, LoadingCards, PageTitle, Select, Sheet, Textarea, cardClass } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 30;
const emptyCourse = { name: '', slug: '', field: '', degree: '', durationYears: '', description: '', careers: '', aliases: '' };

export default function ManageCoursesPage() {
  const canWrite = useCan('data.write');
  const canDelete = useCan('data.delete');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [field, setField] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Loose | 'new' | null>(null);
  const [form, setForm] = useState(emptyCourse);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => setPage(1), [debounced, field]);

  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const query = useQuery({
    queryKey: ['adm', 'manage', 'courses', { debounced, field, page }],
    queryFn: () => manage.courses({ q: debounced, field, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const close = () => {
    setEditing(null);
    setForm(emptyCourse);
  };
  const save = useAdmWrite((input: Loose) => (editing && editing !== 'new' ? manage.updateCourse(editing.id, input) : manage.createCourse(input)), editing === 'new' ? 'Course added' : 'Course saved', close);
  const remove = useAdmWrite(manage.deleteCourse, 'Course deleted');
  const set = (key: keyof typeof emptyCourse) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const open = (course: Loose | 'new') => {
    setEditing(course);
    setForm(
      course === 'new'
        ? emptyCourse
        : {
            name: course.name ?? '',
            slug: course.slug ?? '',
            field: course.field ?? '',
            degree: course.degree ?? '',
            durationYears: course.durationYears != null ? String(course.durationYears) : '',
            description: course.description ?? '',
            careers: (course.careers ?? []).join('\n'),
            aliases: (course.aliases ?? []).join('\n'),
          },
    );
  };

  return (
    <div>
      <PageTitle
        title="Courses"
        description="The shared list of courses. Each institution then offers some of them, with its own requirements."
        action={
          canWrite ? (
            <Button onClick={() => open('new')} className="w-full sm:w-auto">
              <Plus className="h-4 w-4" aria-hidden /> Add course
            </Button>
          ) : undefined
        }
      />
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_240px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
          <Input type="search" aria-label="Search courses" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search courses" className="pl-10" />
        </div>
        <Select aria-label="Field" value={field} onChange={(event) => setField(event.target.value)}>
          <option value="">All fields</option>
          {meta?.fields.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingCards count={4} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={BookOpen} title="No courses found">{debounced || field ? 'Try another search.' : 'Add the first course.'}</EmptyState>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {query.data.items.map((course) => (
              <li key={course.id} className={cn(cardClass, 'flex flex-col gap-3 p-4')}>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-950 dark:text-foreground">{course.name}</p>
                  <p className="text-xs text-gray-500">
                    {[course.field, course.degree, course.durationYears ? `${course.durationYears} years` : null].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-1 text-xs tabular-nums text-gray-600 dark:text-muted-foreground">
                    Offered at {course._count?.offerings ?? 0} {course._count?.offerings === 1 ? 'institution' : 'institutions'}
                  </p>
                </div>
                {(canWrite || canDelete) && (
                  <div className="mt-auto flex flex-wrap gap-2">
                    {canWrite && (
                      <Button variant="small" onClick={() => open(course)}>
                        <Pencil className="h-4 w-4" aria-hidden /> Edit
                      </Button>
                    )}
                    {canDelete && <DeleteButton what={course.name} loading={remove.isPending && remove.variables === course.id} disabled={(course._count?.offerings ?? 0) > 0} onConfirm={() => remove.mutate(course.id)} />}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}

      <Sheet open={editing !== null} onClose={close} title={editing === 'new' ? 'Add a course' : 'Edit course'}>
        <div className="space-y-3">
          <Field label="Name">
            <Input value={form.name} onChange={set('name')} maxLength={160} placeholder="e.g. Computer Science" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Field" hint="Groups courses, e.g. 'Sciences'.">
              <Input value={form.field} onChange={set('field')} maxLength={80} list="course-fields" />
              <datalist id="course-fields">
                {meta?.fields.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>
            {editing !== 'new' && (
              <Field label="Web address">
                <Input value={form.slug} onChange={set('slug')} maxLength={120} />
              </Field>
            )}
            <Field label="Degree (optional)">
              <Input value={form.degree} onChange={set('degree')} maxLength={40} placeholder="e.g. B.Sc" />
            </Field>
            <Field label="Years (optional)">
              <Input type="number" inputMode="numeric" min={1} max={8} value={form.durationYears} onChange={set('durationYears')} />
            </Field>
          </div>
          <Field label="Description (optional)">
            <Textarea value={form.description} onChange={set('description')} maxLength={4000} />
          </Field>
          <Field label="Careers (optional)" hint="One per line.">
            <Textarea value={form.careers} onChange={set('careers')} className="min-h-[72px]" />
          </Field>
          <Field label="Other names (optional)" hint="One per line, used in search, e.g. 'Comp Sci'.">
            <Textarea value={form.aliases} onChange={set('aliases')} className="min-h-[72px]" />
          </Field>
          <Button
            block
            loading={save.isPending}
            disabled={form.name.trim().length < 2 || form.field.trim().length < 2}
            onClick={() =>
              save.mutate({
                name: form.name.trim(),
                ...(editing !== 'new' && form.slug.trim() ? { slug: form.slug.trim() } : {}),
                field: form.field.trim(),
                degree: textOrNull(form.degree),
                durationYears: numberOrNull(form.durationYears),
                description: textOrNull(form.description),
                careers: splitLines(form.careers),
                aliases: splitLines(form.aliases),
              })
            }
          >
            Save course
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Bookmark, Star, Trash2 } from 'lucide-react';
import { getSaved, saveInstitution, unsaveCourse, unsaveInstitution, unshortlist, type Loose } from '@/lib/api/admissions';
import { CheckEligibilityButton } from '@/components/admissions/data-views';
import { Button, ButtonLink, Card, DemoTag, EmptyState, ErrorState, LoadingCards, PageTitle, SectionTitle, VerificationBadge } from '@/components/admissions/ui';
import { errorMessage } from '@/lib/admissions';
import { useToast } from '@/hooks/use-toast';

export default function SavedPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ['adm', 'saved'], queryFn: getSaved });
  const onError = (error: unknown) => toast({ title: errorMessage(error), variant: 'destructive' });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['adm'] });
  const toggleNotify = useMutation({ mutationFn: (entry: Loose) => saveInstitution(entry.institution.id, !entry.notify), onSuccess: refresh, onError });
  const removeInstitution = useMutation({ mutationFn: unsaveInstitution, onSuccess: refresh, onError });
  const removeCourse = useMutation({ mutationFn: unsaveCourse, onSuccess: refresh, onError });
  const removeShortlist = useMutation({ mutationFn: unshortlist, onSuccess: refresh, onError });

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const { institutions, courses, shortlist } = query.data;

  return (
    <div className="space-y-6">
      <PageTitle title="Saved" description="Your shortlist, the institutions you follow and the courses you saved." />

      <Card>
        <SectionTitle title="Shortlist" description="Course and institution pairs you are seriously considering." />
        {shortlist.length === 0 ? (
          <p className="text-sm text-gray-500">Nothing shortlisted. Use the Shortlist button on a course page or a recommendation.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {shortlist.map((entry: Loose) => (
              <li key={entry.id} className="rounded-2xl border border-gray-100 p-3.5 dark:border-border">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/admissions/programmes/${entry.offering.id}`} className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold text-gray-950 hover:text-brand dark:text-foreground">
                      <Star className="h-4 w-4 flex-none fill-amber-400 text-amber-400" aria-hidden />
                      {entry.offering.course?.name}
                    </p>
                    <p className="text-xs text-gray-500">{entry.offering.institution?.name}</p>
                  </Link>
                  <Button variant="ghost" aria-label="Remove from shortlist" loading={removeShortlist.isPending && removeShortlist.variables === entry.offering.id} onClick={() => removeShortlist.mutate(entry.offering.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
                {entry.note && <p className="mt-1 text-sm text-gray-600">{entry.note}</p>}
                {entry.offering.institution?.isDemo && <DemoTag className="mt-1" />}
                <div className="mt-3">
                  <CheckEligibilityButton offeringId={entry.offering.id} variant="smallPrimary" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle title="Institutions you follow" description="We notify you when a checked announcement is published for these." />
        {institutions.length === 0 ? (
          <EmptyState icon={Bookmark} title="No saved institutions" action={<ButtonLink href="/admissions/universities" variant="secondary" block>Explore institutions</ButtonLink>}>
            Save an institution from its page to follow its announcements.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {institutions.map((entry: Loose) => (
              <li key={entry.id} className="flex items-center justify-between gap-2 py-3">
                <Link href={`/admissions/universities/${entry.institution.slug}`} className="min-w-0">
                  <p className="truncate font-semibold text-gray-950 hover:text-brand dark:text-foreground">{entry.institution.name}</p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                    {[entry.institution.city, entry.institution.state].filter(Boolean).join(', ')}
                    <VerificationBadge status={entry.institution.verification} />
                    {entry.institution.isDemo && <DemoTag />}
                  </p>
                </Link>
                <div className="flex flex-none gap-1">
                  <Button
                    variant="ghost"
                    aria-label={entry.notify ? 'Turn off alerts' : 'Turn on alerts'}
                    aria-pressed={entry.notify}
                    loading={toggleNotify.isPending && toggleNotify.variables?.id === entry.id}
                    onClick={() => toggleNotify.mutate(entry)}
                  >
                    {entry.notify ? <Bell className="h-4 w-4 text-brand dark:text-accent2-300" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />}
                  </Button>
                  <Button variant="ghost" aria-label="Remove" loading={removeInstitution.isPending && removeInstitution.variables === entry.institution.id} onClick={() => removeInstitution.mutate(entry.institution.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle title="Saved courses" />
        {courses.length === 0 ? (
          <p className="text-sm text-gray-500">No saved courses.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {courses.map((entry: Loose) => (
              <li key={entry.id} className="flex items-center justify-between gap-2 py-3">
                <Link href={`/admissions/courses/${entry.course.slug}`} className="min-w-0">
                  <p className="truncate font-semibold text-gray-950 hover:text-brand dark:text-foreground">{entry.course.name}</p>
                  {entry.course.field && <p className="text-xs text-gray-500">{entry.course.field}</p>}
                </Link>
                <Button variant="ghost" aria-label="Remove" loading={removeCourse.isPending && removeCourse.variables === entry.course.id} onClick={() => removeCourse.mutate(entry.course.id)}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

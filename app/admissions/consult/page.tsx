'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, CalendarClock, ChevronRight, Star, UserRound, Users } from 'lucide-react';
import { listCategories, listConsultants } from '@/lib/api/admissions';
import { ButtonLink, Chip, EmptyState, ErrorState, LoadingCards, Notice, PageTitle, cardClass } from '@/components/admissions/ui';
import { errorMessage, formatDateTime } from '@/lib/admissions';
import { naira } from '@/lib/money';
import { cn } from '@/lib/utils';

export default function ConsultPage() {
  return (
    <Suspense fallback={<LoadingCards count={3} />}>
      <Consult />
    </Suspense>
  );
}

function Consult() {
  const params = useSearchParams();
  const [category, setCategory] = useState(params.get('topic') ?? '');
  const categories = useQuery({ queryKey: ['adm', 'categories'], queryFn: listCategories, staleTime: 10 * 60_000 });
  const consultants = useQuery({ queryKey: ['adm', 'consultants', category], queryFn: () => listConsultants({ category, pageSize: 50 }) });

  return (
    <div className="space-y-5">
      <PageTitle
        title="Consult an adviser"
        description="One-to-one sessions with consultants approved by the DoLearnn team. Pay securely with Paystack. Cancel in time and you get a refund."
        action={<ButtonLink href="/admissions/consultant" variant="small">Become a consultant</ButtonLink>}
      />

      {categories.data && categories.data.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip active={!category} onClick={() => setCategory('')}>All topics</Chip>
          {categories.data.map((item) => (
            <Chip key={item.id} active={category === item.slug} onClick={() => setCategory(item.slug)}>
              {item.name}
            </Chip>
          ))}
        </div>
      )}

      {consultants.isLoading ? (
        <LoadingCards count={3} className="sm:grid-cols-2" />
      ) : consultants.isError ? (
        <ErrorState message={errorMessage(consultants.error)} onRetry={() => consultants.refetch()} />
      ) : !consultants.data?.items.length ? (
        <EmptyState icon={Users} title="No consultants available yet">
          {category ? 'Nobody offers this topic yet. Try another topic.' : 'Consultants appear here once the DoLearnn team has approved them.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {consultants.data.items.map((consultant) => (
            <li key={consultant.id}>
              <Link href={`/admissions/consult/${consultant.id}`} className={cn(cardClass, 'group flex h-full flex-col p-4 transition hover:border-brand/40')}>
                <div className="flex items-start gap-3">
                  <span className="flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-brand dark:bg-brand/30">
                    {consultant.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={consultant.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <UserRound className="h-7 w-7" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-semibold text-gray-950 group-hover:text-brand dark:text-foreground">{consultant.displayName}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-600 dark:text-muted-foreground">
                      {consultant.yearsExperience !== null && <span>{consultant.yearsExperience} years&apos; experience</span>}
                      {consultant.experienceVerified && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Experience checked
                        </span>
                      )}
                    </span>
                    <span className="mt-1 flex items-center gap-1 text-xs text-gray-600 dark:text-muted-foreground">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
                      {consultant.ratingCount > 0 ? (
                        <span className="tabular-nums">
                          {Number(consultant.ratingAvg).toFixed(1)} ({consultant.ratingCount} {consultant.ratingCount === 1 ? 'review' : 'reviews'})
                        </span>
                      ) : (
                        'No reviews yet'
                      )}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 flex-none text-gray-400" aria-hidden />
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-gray-700 dark:text-foreground">{consultant.bio}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {consultant.categories.slice(0, 3).map((item: { id: string; name: string }) => (
                    <span key={item.id} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-muted dark:text-foreground">
                      {item.name}
                    </span>
                  ))}
                  {consultant.categories.length > 3 && <span className="text-xs text-gray-500">+{consultant.categories.length - 3}</span>}
                </div>
                <div className="mt-auto flex items-end justify-between gap-2 pt-4">
                  <span className="flex items-center gap-1 text-xs text-gray-600 dark:text-muted-foreground">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                    {consultant.nextAvailable ? `Next: ${formatDateTime(consultant.nextAvailable)}` : 'No open times'}
                  </span>
                  <span className="text-right">
                    <span className="block font-display text-lg font-semibold tabular-nums text-gray-950 dark:text-foreground">{consultant.price > 0 ? naira(consultant.price) : 'Free'}</span>
                    <span className="block text-xs text-gray-500">{consultant.sessionMinutes} minutes</span>
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Notice tone="info" title="Consultants give advice, not admission">
        No consultant can secure admission or change a result. Never pay anyone outside DoLearnn who promises admission. Report it to us instead.
      </Notice>
    </div>
  );
}

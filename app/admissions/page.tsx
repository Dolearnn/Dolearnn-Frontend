'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Building2, Calculator, ClipboardCheck, GraduationCap, LineChart, MessagesSquare, Search, Sparkles } from 'lucide-react';
import { getMeta, listAnnouncements, quickSearch } from '@/lib/api/admissions';
import { useAdmissionsUser } from '@/components/admissions/auth';
import { useLaunch, type Feature } from '@/components/admissions/launch';
import { NotifyForm } from '@/components/admissions/NotifyForm';
import { ButtonLink, DemoTag, Hero, ListGroup, ListRow, SectionTitle, VerificationBadge, cardClass } from '@/components/admissions/ui';
import { announcementKindLabel, formatDate, label, registerHref, verificationHelp } from '@/lib/admissions';
import { cn } from '@/lib/utils';

const actions: Array<{ href: string; icon: typeof Calculator; title: string; body: string; feature: Feature }> = [
  { href: '/admissions/dashboard/eligibility', icon: ClipboardCheck, title: 'Check eligibility', body: 'Compare your UTME and O\'Level results with a course\'s published requirements.', feature: 'account' },
  { href: '/admissions/cut-off-marks', icon: Calculator, title: 'Calculate your aggregate', body: 'Apply an institution\'s screening formula to your scores, step by step.', feature: 'tools' },
  { href: '/admissions/dashboard/recommendations', icon: Sparkles, title: 'Get recommendations', body: 'See where your results are competitive, a reach, or a sensible alternative.', feature: 'account' },
  { href: '/admissions/consult', icon: MessagesSquare, title: 'Talk to an adviser', body: 'Book a one-to-one session with an approved admissions consultant.', feature: 'advisers' },
];

export default function AdmissionsHome() {
  const { user } = useAdmissionsUser();
  const launch = useLaunch();
  // Step A: requirements only. Accounts, cut-offs, the calculator and advisers open later.
  const stepA = !launch.can('tools');
  const openActions = actions.filter((action) => launch.can(action.feature));
  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const { data: announcements } = useQuery({ queryKey: ['adm', 'announcements', 'home'], queryFn: () => listAnnouncements({ pageSize: 4 }) });

  return (
    <div className="space-y-8 sm:space-y-10">
      <Hero className="lg:px-10 lg:py-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-end lg:gap-12">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-accent2-300">DoLearnn Admissions</p>
            <h1 className="mt-1.5 max-w-xl font-display text-[28px] font-semibold leading-[1.12] tracking-[-0.02em] [text-wrap:balance] sm:text-[34px] lg:text-[38px]">
              Know where your results can take you
            </h1>
            <p className="mt-2.5 max-w-lg text-[14px] leading-relaxed text-white/75 [text-wrap:pretty] sm:text-[15px]">
              {stepA
                ? 'Course requirements and JAMB subject combinations for Nigerian universities, with the source of every rule. No guesses, no admission “chances”.'
                : <>Requirements, past cut-off marks and aggregate formulas for Nigerian institutions, with the source of every number. No guesses, no admission &ldquo;chances&rdquo;.</>}
            </p>
            <HeroSearch />
            <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
              <Link href={stepA ? '/admissions/requirements' : user ? '/admissions/dashboard' : registerHref('/admissions/dashboard/profile')} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-accent2-400 px-4 text-sm font-semibold text-brand transition-[background-color,transform] duration-150 hover:bg-accent2-300 active:scale-[0.97]">
                {stepA ? 'Check course requirements' : user ? 'Open my admissions' : 'Get started free'} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/admissions/how-it-works" className="inline-flex min-h-[44px] items-center justify-center text-sm font-medium text-white/80 underline-offset-4 hover:text-white hover:underline">
                How it works
              </Link>
            </div>
          </div>

          {/* Shown only once there is data: never "0 institutions, 0 courses". */}
          {meta && meta.counts.institutions > 0 && meta.counts.courses > 0 && (
            <dl className="grid grid-cols-3 divide-x divide-white/10 overflow-hidden rounded-2xl bg-white/[0.06] ring-1 ring-inset ring-white/10 lg:grid-cols-1 lg:divide-x-0 lg:divide-y">
              {[
                { label: 'Institutions', value: meta.counts.institutions, href: '/admissions/universities' },
                { label: 'Courses', value: meta.counts.courses, href: '/admissions/courses' },
                { label: 'Course listings', value: meta.counts.offerings, href: '/admissions/courses' },
              ].map((stat) => (
                <Link key={stat.label} href={stat.href} className="group flex flex-col-reverse px-3 py-3 transition-colors hover:bg-white/[0.06] sm:px-4 lg:flex-row-reverse lg:items-baseline lg:justify-between lg:py-3.5">
                  <dt className="text-xs text-white/60 group-hover:text-white/80">{stat.label}</dt>
                  <dd className="font-display text-xl font-semibold tabular-nums tracking-tight sm:text-2xl">{stat.value.toLocaleString('en-NG')}</dd>
                </Link>
              ))}
            </dl>
          )}
        </div>
      </Hero>

      {openActions.length > 0 && (
        <section>
          <SectionTitle title="What you can do" />
          <ListGroup columns={2}>
            {openActions.map((action) => (
              <ListRow key={action.href} href={action.href} icon={action.icon} title={action.title} description={action.body} />
            ))}
          </ListGroup>
        </section>
      )}

      {stepA && (
        <section className={cn(cardClass, 'grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-10')}>
          <div>
            <h2 className="font-display text-lg font-semibold text-gray-950 dark:text-foreground">More is coming</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-gray-600 [text-wrap:pretty] dark:text-muted-foreground">
              Past cut-off marks, an aggregate calculator, eligibility checks and approved admission advisers open next. Leave your WhatsApp number and we will tell you when they do.
            </p>
          </div>
          <NotifyForm />
        </section>
      )}

      <section>
        <SectionTitle title="Explore" />
        <ListGroup columns={3}>
          {[
            { href: '/admissions/universities', icon: Building2, title: 'Universities', body: 'Profiles, faculties, courses and fees.', feature: 'directory' as Feature },
            { href: '/admissions/courses', icon: BookOpen, title: 'Courses', body: 'Compare one course across institutions.', feature: 'directory' as Feature },
            { href: '/admissions/requirements', icon: ClipboardCheck, title: 'Requirements', body: 'JAMB subjects and O\'Level grades for a course.', feature: 'directory' as Feature },
            { href: '/admissions/cut-off-marks', icon: LineChart, title: 'Cut-off marks', body: 'Past cut-offs as charts and tables.', feature: 'tools' as Feature },
          ]
            // Requirements stands in for cut-off marks until cut-offs open.
            .filter((item) => launch.can(item.feature) && (stepA || !item.href.endsWith('/requirements')))
            .map((item) => (
            <ListRow key={item.href} href={item.href} icon={item.icon} title={item.title} description={item.body} />
          ))}
        </ListGroup>
      </section>

      <section>
        <SectionTitle title="How we label our data" description="Admissions rules change every year. Each record shows how far we have checked it." />
        <dl className={cn(cardClass, 'grid grid-cols-1 gap-px overflow-hidden bg-gray-100 dark:bg-border sm:grid-cols-2 lg:grid-cols-4')}>
          {(['OFFICIAL', 'VERIFIED', 'UNVERIFIED', 'OUTDATED'] as const).map((status) => (
            <div key={status} className="flex flex-col gap-1.5 bg-white px-4 py-3.5 dark:bg-card">
              <dt>
                <VerificationBadge status={status} />
              </dt>
              <dd className="text-[13px] leading-relaxed text-gray-600 dark:text-muted-foreground">{verificationHelp[status]}</dd>
            </div>
          ))}
        </dl>
      </section>

      {announcements && announcements.items.length > 0 && (
        <section>
          <SectionTitle title="Latest announcements" />
          <ListGroup columns={2}>
            {announcements.items.map((item) => (
              <li key={item.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-gray-500 dark:text-muted-foreground">{label(announcementKindLabel, item.kind)}</span>
                  <VerificationBadge status={item.verification} />
                  {item.institution?.isDemo && <DemoTag />}
                </div>
                <p className="mt-1 text-[15px] font-medium leading-snug text-gray-950 dark:text-foreground">{item.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-gray-500 dark:text-muted-foreground">
                  {item.institution && (
                    <Link href={`/admissions/universities/${item.institution.slug}`} className="inline-flex min-h-[40px] items-center font-medium text-brand hover:underline dark:text-accent2-300">
                      {item.institution.name}
                    </Link>
                  )}
                  {item.deadline && <span>Deadline {formatDate(item.deadline)}</span>}
                </p>
              </li>
            ))}
          </ListGroup>
        </section>
      )}

      {launch.can('advisers') && (
      <section className={cn(cardClass, 'flex flex-col gap-4 bg-brand-50/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:bg-card')}>
        <div className="flex gap-3">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white text-brand shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:bg-muted dark:text-accent2-300">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-gray-950 dark:text-foreground">Need a person to talk it through?</h2>
            <p className="mt-0.5 max-w-lg text-[13px] leading-relaxed text-gray-600 dark:text-muted-foreground">Book an adviser reviewed by the DoLearnn team. Pay with Paystack and get a refund if you cancel in time.</p>
          </div>
        </div>
        <ButtonLink href="/admissions/consult" className="w-full sm:w-auto">
          Find an adviser
        </ButtonLink>
      </section>
      )}
    </div>
  );
}

function HeroSearch() {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  const { data, isFetching } = useQuery({ queryKey: ['adm', 'search', debounced], queryFn: () => quickSearch(debounced), enabled: debounced.length >= 2 });
  const results = [
    ...(data?.institutions ?? []).map((item) => ({ key: `i-${item.id}`, href: `/admissions/universities/${item.slug}`, name: item.name, sub: [item.city, item.state].filter(Boolean).join(', ') || 'Institution' })),
    ...(data?.courses ?? []).map((item) => ({ key: `c-${item.id}`, href: `/admissions/courses/${item.slug}`, name: item.name, sub: item.field ? `Course · ${item.field}` : 'Course' })),
  ];

  return (
    <div className="relative mt-5 max-w-xl">
      <label htmlFor="adm-search" className="sr-only">
        Search institutions and courses
      </label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-400" aria-hidden />
      <input
        id="adm-search"
        type="search"
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="Search a university or course"
        autoComplete="off"
        className="h-11 w-full rounded-xl border-0 bg-white pl-10 pr-4 text-base text-gray-900 shadow-[0_1px_2px_rgba(0,0,0,0.08)] placeholder:text-gray-400 focus:outline-none focus:ring-[3px] focus:ring-accent2-400/60 sm:text-sm"
      />
      {debounced.length >= 2 && (
        <div className="absolute inset-x-0 top-[3.25rem] z-20 overflow-hidden rounded-xl bg-white text-gray-900 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.25)] ring-1 ring-black/5">
          {results.length === 0 ? (
            <p className="p-4 text-sm text-gray-600">{isFetching ? 'Searching…' : 'Nothing found. Try another spelling.'}</p>
          ) : (
            <ul>
              {results.map((result) => (
                <li key={result.key}>
                  <Link href={result.href} className="block min-h-[44px] border-b border-gray-100 px-4 py-2.5 last:border-0 hover:bg-gray-50">
                    <span className="block text-sm font-semibold">{result.name}</span>
                    <span className="block text-xs text-gray-500">{result.sub}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Building2, Calculator, ClipboardCheck, GraduationCap, LineChart, MessagesSquare, Search, Sparkles } from 'lucide-react';
import { getMeta, listAnnouncements, quickSearch } from '@/lib/api/admissions';
import { useAdmissionsUser } from '@/components/admissions/auth';
import { ButtonLink, Card, DemoTag, Hero, SectionTitle, VerificationBadge, cardClass } from '@/components/admissions/ui';
import { announcementKindLabel, formatDate, label, registerHref, verificationHelp } from '@/lib/admissions';
import { cn } from '@/lib/utils';

const actions = [
  { href: '/admissions/dashboard/eligibility', icon: ClipboardCheck, title: 'Check eligibility', body: 'Compare your UTME and O\'Level results with a course\'s published requirements.' },
  { href: '/admissions/cut-off-marks', icon: Calculator, title: 'Calculate your aggregate', body: 'Apply an institution\'s screening formula to your scores, step by step.' },
  { href: '/admissions/dashboard/recommendations', icon: Sparkles, title: 'Get recommendations', body: 'See where your results are competitive, a reach, or a sensible alternative.' },
  { href: '/admissions/consult', icon: MessagesSquare, title: 'Talk to an adviser', body: 'Book a one-to-one session with an approved admissions consultant.' },
];

export default function AdmissionsHome() {
  const { user } = useAdmissionsUser();
  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const { data: announcements } = useQuery({ queryKey: ['adm', 'announcements', 'home'], queryFn: () => listAnnouncements({ pageSize: 4 }) });

  return (
    <div className="space-y-10">
      <Hero>
        <p className="text-sm font-semibold text-accent2-300">DoLearnn Admissions</p>
        <h1 className="mt-2 max-w-2xl font-display text-3xl font-bold leading-tight tracking-tight [text-wrap:balance] sm:text-4xl">
          Know where your results can take you
        </h1>
        <p className="mt-3 max-w-xl text-sm text-white/80 sm:text-base">
          Admission requirements, past cut-off marks and aggregate formulas for Nigerian institutions, with the source of every number. No guesses, no admission &ldquo;chances&rdquo;.
        </p>
        <HeroSearch />
        <div className="mt-5 grid gap-2 sm:flex">
          <Link href={user ? '/admissions/dashboard' : registerHref('/admissions/dashboard/profile')} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-accent2-400 px-5 text-sm font-semibold text-brand transition hover:bg-accent2-300 active:scale-[0.98]">
            {user ? 'Open my admissions' : 'Get started free'} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link href="/admissions/how-it-works" className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/30 px-5 text-sm font-semibold text-white transition hover:bg-white/10">
            How it works
          </Link>
        </div>
      </Hero>

      {meta && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Institutions', value: meta.counts.institutions, href: '/admissions/universities' },
            { label: 'Courses', value: meta.counts.courses, href: '/admissions/courses' },
            { label: 'Course listings', value: meta.counts.offerings, href: '/admissions/courses' },
          ].map((stat) => (
            <Link key={stat.label} href={stat.href} className={cn(cardClass, 'p-4 transition hover:border-brand/40')}>
              <p className="text-xs font-semibold text-gray-500 dark:text-muted-foreground">{stat.label}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-gray-950 dark:text-foreground">{stat.value.toLocaleString('en-NG')}</p>
            </Link>
          ))}
        </div>
      )}

      <section>
        <SectionTitle title="What you can do" />
        <div className="grid gap-3 sm:grid-cols-2">
          {actions.map((action) => (
            <Link key={action.href} href={action.href} className={cn(cardClass, 'group flex gap-3 p-4 transition hover:border-brand/40')}>
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-accent2-100 text-brand dark:bg-accent2-500/20 dark:text-accent2-300">
                <action.icon className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="block font-display text-base font-bold text-gray-950 group-hover:text-brand dark:text-foreground">{action.title}</span>
                <span className="mt-0.5 block text-sm text-gray-600 dark:text-muted-foreground">{action.body}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle title="Explore" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { href: '/admissions/universities', icon: Building2, title: 'Universities', body: 'Profiles, faculties, courses and fees.' },
            { href: '/admissions/courses', icon: BookOpen, title: 'Courses', body: 'Compare one course across institutions.' },
            { href: '/admissions/cut-off-marks', icon: LineChart, title: 'Cut-off marks', body: 'Past cut-offs as charts and tables.' },
          ].map((item) => (
            <Link key={item.href} href={item.href} className={cn(cardClass, 'group flex items-center gap-3 p-4 transition hover:border-brand/40')}>
              <item.icon className="h-5 w-5 flex-none text-brand dark:text-accent2-300" aria-hidden />
              <span className="min-w-0">
                <span className="block font-semibold text-gray-950 group-hover:text-brand dark:text-foreground">{item.title}</span>
                <span className="block text-sm text-gray-600 dark:text-muted-foreground">{item.body}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle title="How we label our data" description="Admissions rules change every year. Each record shows how far we have checked it." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(['OFFICIAL', 'VERIFIED', 'UNVERIFIED', 'OUTDATED'] as const).map((status) => (
            <Card key={status} className="p-4">
              <VerificationBadge status={status} />
              <p className="mt-2 text-sm text-gray-600 dark:text-muted-foreground">{verificationHelp[status]}</p>
            </Card>
          ))}
        </div>
      </section>

      {announcements && announcements.items.length > 0 && (
        <section>
          <SectionTitle title="Latest announcements" />
          <ul className="grid gap-3 sm:grid-cols-2">
            {announcements.items.map((item) => (
              <li key={item.id} className={cn(cardClass, 'p-4')}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-gray-500 dark:text-muted-foreground">{label(announcementKindLabel, item.kind)}</span>
                  <VerificationBadge status={item.verification} />
                  {item.institution?.isDemo && <DemoTag />}
                </div>
                <p className="mt-1.5 font-semibold text-gray-950 dark:text-foreground">{item.title}</p>
                {item.institution && (
                  <Link href={`/admissions/universities/${item.institution.slug}`} className="inline-flex min-h-[44px] items-center text-sm text-brand hover:underline dark:text-accent2-300">
                    {item.institution.name}
                  </Link>
                )}
                {item.deadline && <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">Deadline: {formatDate(item.deadline)}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Hero className="sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div>
          <GraduationCap className="h-7 w-7 text-accent2-300" aria-hidden />
          <h2 className="mt-2 font-display text-xl font-bold">Need a person to talk it through?</h2>
          <p className="mt-1 max-w-lg text-sm text-white/80">Our consultants are reviewed by the DoLearnn team. Pay securely with Paystack and get a refund if you cancel in time.</p>
        </div>
        <ButtonLink href="/admissions/consult" variant="mint" className="mt-4 w-full sm:mt-0 sm:w-auto">
          Find an adviser
        </ButtonLink>
      </Hero>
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
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden />
      <input
        id="adm-search"
        type="search"
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="Search a university or course"
        autoComplete="off"
        className="h-12 w-full rounded-2xl border-0 bg-white pl-12 pr-4 text-base text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-accent2-400"
      />
      {debounced.length >= 2 && (
        <div className="absolute inset-x-0 top-14 z-20 overflow-hidden rounded-2xl bg-white text-gray-900 shadow-xl ring-1 ring-black/5">
          {results.length === 0 ? (
            <p className="p-4 text-sm text-gray-600">{isFetching ? 'Searching…' : 'Nothing found. Try another spelling.'}</p>
          ) : (
            <ul>
              {results.map((result) => (
                <li key={result.key}>
                  <Link href={result.href} className="block min-h-[48px] border-b border-gray-100 px-4 py-2.5 last:border-0 hover:bg-gray-50">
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

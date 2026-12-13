'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import SendResetLink from '@/components/admin/SendResetLink';
import { Segments, card, lagosTime } from '@/components/admin/messages/parts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { activityKeys, listProblems, type Problem, type ProblemPerson } from '@/lib/api/activity-log';
import { cn } from '@/lib/utils';
import ContactButton from './ContactButton';
import { count, timeAgo } from './format';

const LOGIN_PAGE = 'https://www.dolearnn.com/login';
const FIRST_SHOWN = 5;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** What went wrong for students, the same thing grouped, each with the one thing to do. */
export default function ProblemsTab({ onOpen, onDetails }: { onOpen: (id: string) => void; onDetails: (action: string) => void }) {
  const [period, setPeriod] = useState<'1' | '7'>('1');
  const query = useQuery({ queryKey: activityKeys.problems(Number(period)), queryFn: () => listProblems(Number(period)) });
  const span = period === '1' ? 'today' : 'in the last 7 days';

  return (
    <div className="space-y-4">
      <div className="sm:max-w-xs">
        <Segments label="Period" options={[['1', 'Today'], ['7', 'Last 7 days']] as const} value={period} onChange={setPeriod} />
      </div>

      {query.isLoading ? (
        <div className="space-y-3" aria-busy>
          <Skeleton className="h-28 rounded-3xl" />
          <Skeleton className="h-28 rounded-3xl" />
        </div>
      ) : !query.data ? (
        <div className={cn(card, 'p-5')}>
          <p className="text-sm text-red-700 dark:text-red-300">The problems could not load.</p>
          <Button variant="outline" onClick={() => void query.refetch()} className="mt-3 h-11 rounded-2xl px-4">
            Try again
          </Button>
        </div>
      ) : (
        <>
          {query.data.open.length === 0 ? (
            <p className={cn(card, 'flex items-center gap-2.5 p-5 text-sm text-gray-800 dark:text-foreground/90')}>
              <CheckCircle2 className="h-5 w-5 shrink-0 text-accent2-600 dark:text-accent2-400" aria-hidden />
              No student needs help with an error {span}.
            </p>
          ) : (
            query.data.open.map((problem) => <ProblemCard key={problem.key} problem={problem} onOpen={onOpen} onDetails={onDetails} />)
          )}

          {query.data.closed.length > 0 && (
            <section aria-labelledby="sorted-heading" className={card}>
              <h2 id="sorted-heading" className="px-4 pb-1 pt-4 font-display text-base font-bold text-gray-950 dark:text-foreground sm:px-5">
                Nothing to do
              </h2>
              <ul className="divide-y divide-gray-100 dark:divide-border">
                {query.data.closed.map((problem) => (
                  <li key={problem.key} className="px-4 py-3 text-sm sm:px-5">
                    <p className="text-gray-800 dark:text-foreground/90">
                      {problem.title}
                      {problem.reason && <span className="text-gray-500 dark:text-muted-foreground"> · {problem.reason}</span>}
                    </p>
                    <p className="text-xs leading-5 text-gray-500 dark:text-muted-foreground">
                      {tally(problem)}. {problem.visitors ? 'Not signed in, so there is nobody to write to.' : settled(problem.people)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="px-1 text-xs leading-5 text-gray-500 dark:text-muted-foreground">
            Students {span}, Lagos time. Staff failures are in Everything. You also get an alert when a student cannot sign in several times in a
            row.
          </p>
        </>
      )}
    </div>
  );
}

function tally(problem: Problem) {
  const times = count(problem.times, 'time');
  return problem.visitors ? times : `${times} · ${count(problem.people.length, 'student')}`;
}

function settled(people: ProblemPerson[]) {
  const sent = people.filter((person) => person.sorted === 'LINK_SENT').length;
  if (sent === 0) return 'It has worked for them since.';
  if (sent === people.length) return 'A reset link has been sent.';
  return 'A reset link was sent, or it has worked since.';
}

function ProblemCard({
  problem,
  onOpen,
  onDetails,
}: {
  problem: Problem;
  onOpen: (id: string) => void;
  onDetails: (action: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? problem.people : problem.people.slice(0, FIRST_SHOWN);

  return (
    <section className={card}>
      <div className="p-4 sm:flex sm:items-start sm:justify-between sm:gap-4 sm:p-5">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-gray-950 dark:text-foreground">{problem.title}</h2>
          {problem.reason && <p className="mt-0.5 break-words text-sm text-gray-700 dark:text-foreground/80">{problem.reason}</p>}
          <p className="mt-1 text-sm tabular-nums text-gray-500 dark:text-muted-foreground">
            {tally(problem)}
            {problem.visitors && ` · last ${lagosTime(problem.lastAt)}`}
          </p>
        </div>
        {problem.fix === 'DETAILS' && (
          <Button onClick={() => onDetails(problem.action)} className="mt-3 h-11 rounded-2xl px-4 max-sm:w-full sm:mt-0">
            See the details
          </Button>
        )}
      </div>
      {problem.people.length > 0 && (
        <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
          {shown.map((person) => (
            <li key={person.id} className="px-4 py-3 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:px-5">
              <button
                type="button"
                onClick={() => onOpen(person.id)}
                className="flex min-h-[44px] min-w-0 flex-col justify-center rounded-lg text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="font-semibold text-gray-950 hover:underline dark:text-foreground">{person.name}</span>
                <span className="text-xs tabular-nums text-gray-500 dark:text-muted-foreground">
                  {count(person.times, 'time')} · {timeAgo(person.lastAt).toLowerCase()}
                </span>
              </button>
              <div className="mt-2 shrink-0 sm:mt-0">
                <PersonFix problem={problem} person={person} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {problem.people.length > FIRST_SHOWN && (
        <div className="border-t border-gray-100 p-3 dark:border-border">
          <Button variant="ghost" onClick={() => setShowAll(!showAll)} className="h-11 w-full rounded-2xl">
            {showAll ? 'Show fewer' : `Show all ${problem.people.length}`}
          </Button>
        </div>
      )}
    </section>
  );
}

function PersonFix({ problem, person }: { problem: Problem; person: ProblemPerson }) {
  if (person.sorted) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-muted-foreground">
        <CheckCircle2 className="h-4 w-4 text-accent2-600 dark:text-accent2-400" aria-hidden />
        {person.sorted === 'LINK_SENT' ? 'Reset link sent' : 'Worked since'}
      </p>
    );
  }
  if (problem.fix === 'RESET') return <SendResetLink userId={person.id} />;
  if (problem.fix === 'LOGIN') {
    return (
      <ContactButton
        person={person}
        label="Show them how to log in"
        message={`You already have an account with us, so you can log in here: ${LOGIN_PAGE} If you do not remember your password, tap "Forgot password" on that page.`}
      />
    );
  }
  return (
    <ContactButton
      person={person}
      message={`We noticed you ${lowerFirst(problem.title)}. Is it working now, or can we help?`}
    />
  );
}

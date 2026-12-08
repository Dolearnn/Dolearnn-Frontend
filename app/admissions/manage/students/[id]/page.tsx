'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { getMeta, manage, type Loose } from '@/lib/api/admissions';
import { statusTone } from '@/components/admissions/ops-kit';
import { Card, Detail, ErrorState, LoadingCards, Notice, OutcomeBadge, PageTitle, SectionTitle, StatusPill } from '@/components/admissions/ui';
import {
  bookingStatusLabel,
  errorMessage,
  examBodyLabel,
  examSeriesLabel,
  formatDate,
  formatDateTime,
  label,
  paymentStatusLabel,
  sittingStatusLabel,
  ticketKindLabel,
  ticketStatusLabel,
} from '@/lib/admissions';
import { naira } from '@/lib/money';

export default function ManageStudentPage() {
  const { id } = useParams<{ id: string }>();
  // Fetched once per visit (no refetching) so each look is one audited view.
  const query = useQuery({ queryKey: ['adm', 'manage', 'student', id], queryFn: () => manage.student(id), staleTime: Infinity, refetchOnMount: false });
  const { data: meta } = useQuery({ queryKey: ['adm', 'meta'], queryFn: getMeta, staleTime: 10 * 60_000 });
  const subject = (code: string) => meta?.subjects.find((item) => item.code === code)?.name ?? code;

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const learner = query.data;
  const profile = learner.admProfile;

  return (
    <div className="space-y-5">
      <Link href="/admissions/manage/students" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-brand dark:text-muted-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All learners
      </Link>
      <PageTitle title={learner.name} description={`${learner.email} · DoLearnn account since ${formatDate(learner.createdAt)}`} />
      <Notice tone="warning">This view has been recorded in the admissions audit log.</Notice>

      {!profile ? (
        <Notice tone="info">This learner has not created an admissions profile, or deleted it.</Notice>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <SectionTitle title="Profile" />
            <dl>
              <Detail term="Consent given">{profile.consentAt ? formatDateTime(profile.consentAt) : 'No'}</Detail>
              <Detail term="State of origin">{profile.stateOfOrigin ?? '—'}</Detail>
              <Detail term="Preferred states">{profile.preferredStates.length ? profile.preferredStates.join(', ') : '—'}</Detail>
              <Detail term="Updated">{formatDateTime(profile.updatedAt)}</Detail>
            </dl>
          </Card>

          <Card>
            <SectionTitle title="UTME" />
            {profile.utme.length === 0 ? (
              <p className="text-sm text-gray-500">No UTME result.</p>
            ) : (
              profile.utme.map((result: Loose) => (
                <div key={result.id} className="mb-3 last:mb-0">
                  <p className="text-sm font-semibold text-gray-900 dark:text-foreground">
                    {result.examYear} · total <span className="font-display tabular-nums">{result.total ?? '—'}</span>
                  </p>
                  <ul className="mt-1 grid grid-cols-2 gap-1 text-sm">
                    {result.scores.map((item: Loose) => (
                      <li key={item.id} className="flex justify-between gap-2 rounded-xl bg-gray-50 px-2.5 py-1.5 dark:bg-muted/40">
                        <span className="truncate">{subject(item.subjectCode)}</span>
                        <span className="tabular-nums">{item.score ?? '—'}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </Card>

          <Card>
            <SectionTitle title="O'Level sittings" />
            {profile.sittings.length === 0 ? (
              <p className="text-sm text-gray-500">No sittings.</p>
            ) : (
              profile.sittings.map((sitting: Loose) => (
                <div key={sitting.id} className="mb-3 last:mb-0">
                  <p className="text-sm font-semibold text-gray-900 dark:text-foreground">
                    {label(examBodyLabel, sitting.body)} {sitting.examYear}
                    {sitting.examSeries ? ` ${label(examSeriesLabel, sitting.examSeries)}` : ''} · {label(sittingStatusLabel, sitting.status)}
                  </p>
                  <ul className="mt-1 grid grid-cols-2 gap-1 text-sm">
                    {sitting.grades.map((grade: Loose) => (
                      <li key={grade.id} className="flex justify-between gap-2 rounded-xl bg-gray-50 px-2.5 py-1.5 dark:bg-muted/40">
                        <span className="truncate">{subject(grade.subjectCode)}</span>
                        <span className="font-semibold">{grade.grade}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </Card>

          <Card>
            <SectionTitle title="Post-UTME" />
            {profile.postUtme.length === 0 ? (
              <p className="text-sm text-gray-500">No Post-UTME scores.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {profile.postUtme.map((result: Loose) => (
                  <li key={result.id} className="flex justify-between gap-2">
                    <span>
                      {result.institution?.name}
                      {result.session ? ` (${result.session.name})` : ''}
                    </span>
                    <span className="tabular-nums">
                      {Number(result.score)}/{result.maxScore}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <SectionTitle title="Eligibility checks" />
          {learner.admEligibility.length === 0 ? (
            <p className="text-sm text-gray-500">None saved.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {learner.admEligibility.map((report: Loose) => (
                <li key={report.id}>
                  <p className="font-medium text-gray-900 dark:text-foreground">
                    {report.offering?.course?.name}, {report.offering?.institution?.name}
                  </p>
                  <p className="flex items-center gap-2 text-xs text-gray-500">
                    <OutcomeBadge outcome={report.outcome} /> {formatDate(report.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <SectionTitle title="Bookings" />
          {learner.admBookings.length === 0 ? (
            <p className="text-sm text-gray-500">No bookings.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {learner.admBookings.map((booking: Loose) => (
                <li key={booking.id}>
                  <p className="font-medium text-gray-900 dark:text-foreground">
                    {booking.reference} · {booking.price > 0 ? naira(booking.price) : 'Free'}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                    {formatDateTime(booking.startsAt)}
                    <StatusPill tone={statusTone(booking.status)}>{label(bookingStatusLabel, booking.status)}</StatusPill>
                    <StatusPill tone={statusTone(booking.paymentStatus)}>{label(paymentStatusLabel, booking.paymentStatus)}</StatusPill>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <SectionTitle title="Help requests" />
          {learner.admTickets.length === 0 ? (
            <p className="text-sm text-gray-500">None.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {learner.admTickets.map((ticket: Loose) => (
                <li key={ticket.id}>
                  <p className="font-medium text-gray-900 dark:text-foreground">{ticket.subject}</p>
                  <p className="text-xs text-gray-500">
                    {label(ticketKindLabel, ticket.kind)} · {label(ticketStatusLabel, ticket.status)} · {formatDate(ticket.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

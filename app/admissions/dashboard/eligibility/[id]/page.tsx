'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, MessagesSquare, Printer } from 'lucide-react';
import { getEligibility } from '@/lib/api/admissions';
import { AggregateSteps } from '@/components/admissions/data-views';
import { Button, ButtonLink, Card, CheckStatus, DemoBanner, ErrorState, LoadingCards, Notice, OutcomeBadge, SectionTitle, SourceLine, VerificationBadge } from '@/components/admissions/ui';
import { downloadJson, errorMessage, formatDateTime, outcomeLabel } from '@/lib/admissions';

export default function EligibilityReportPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: ['adm', 'eligibility', id], queryFn: () => getEligibility(id) });

  if (query.isLoading) return <LoadingCards count={3} />;
  if (query.isError || !query.data) return <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  const report = query.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/admissions/dashboard/eligibility" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-brand dark:text-muted-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden /> All reports
        </Link>
        <div className="flex gap-2">
          <Button variant="small" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> Print or save PDF
          </Button>
          <Button variant="small" onClick={() => downloadJson(`eligibility-${report.offering.course.slug}-${report.offering.institution.slug}.json`, report)}>
            <Download className="h-4 w-4" aria-hidden /> Download
          </Button>
        </div>
      </div>

      {report.isDemo && <DemoBanner />}

      <Card>
        <p className="text-xs font-medium text-gray-500">
          Eligibility report · {report.session.name} · {formatDateTime(report.createdAt)}
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-gray-950 dark:text-foreground">{report.offering.course.name}</h1>
        <p className="text-base text-gray-700 dark:text-foreground">
          <Link href={`/admissions/programmes/${report.offering.id}`} className="hover:text-brand hover:underline">
            {report.offering.institution.name}
          </Link>
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <OutcomeBadge outcome={report.outcome} size="lg" />
          {report.provisionalOutcome && report.provisionalOutcome !== report.outcome && (
            <span className="text-sm text-gray-600 dark:text-muted-foreground">
              Provisionally <span className="font-semibold">{outcomeLabel[report.provisionalOutcome]}</span> once pending items are done
            </span>
          )}
        </div>
        <p className="mt-3 text-sm text-gray-800 dark:text-foreground">{report.summary}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span>Requirements used: {report.requirementSession ?? 'none on record'}</span>
          {report.requirementVerification && <VerificationBadge status={report.requirementVerification} />}
        </div>
        {report.requirementSession && report.requirementSession !== report.session.name && (
          <Notice tone="warning" className="mt-3">
            We do not have {report.session.name} requirements for this course yet, so this check uses the {report.requirementSession} rules. Confirm with the institution.
          </Notice>
        )}
        {report.requirementSource && <SourceLine className="mt-2" source={report.requirementSource} />}
      </Card>

      <Card>
        <SectionTitle title="Requirement by requirement" />
        <ol className="space-y-2">
          {report.checks.map((check) => (
            <li key={check.key} className="rounded-xl border border-gray-100 p-3.5 dark:border-border">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-gray-900 dark:text-foreground">{check.requirement}</p>
                <CheckStatus status={check.status} />
              </div>
              <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
                <span className="font-medium text-gray-800 dark:text-foreground">You: </span>
                {check.studentResult}
              </p>
              <p className="mt-1 text-sm text-gray-700 dark:text-foreground">{check.explanation}</p>
              {check.action && <p className="mt-1.5 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">{check.action}</p>}
            </li>
          ))}
        </ol>
      </Card>

      {report.aggregate && (
        <Card>
          <SectionTitle
            title="Aggregate"
            description={
              <span className="inline-flex flex-wrap items-center gap-1.5">
                {report.aggregate.formula.name} ({report.aggregate.formula.sessionName}) <VerificationBadge status={report.aggregate.formula.verification} />
              </span>
            }
          />
          <AggregateSteps result={report.aggregate} />
        </Card>
      )}

      <Notice tone="info" title="What this report means">
        It compares your saved results with the requirements we have on record. It is not an offer or a prediction of admission. Always confirm requirements on the institution&apos;s official portal before you apply.
      </Notice>

      <div className="grid gap-2 print:hidden sm:flex">
        <ButtonLink href={`/admissions/dashboard/analyst?ask=${encodeURIComponent(`Explain my eligibility report for ${report.offering.course.name} at ${report.offering.institution.name}.`)}`} variant="secondary">
          <MessagesSquare className="h-4 w-4" aria-hidden /> Ask the analyst about this
        </ButtonLink>
        <ButtonLink href="/admissions/consult" variant="secondary">
          Talk to an adviser
        </ButtonLink>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Check, Copy, Crown, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { trackEvent } from '@/lib/api/activity';
import { getMyParentReport, parentReportKeys, saveParentContact, type ParentContact } from '@/lib/api/parent-report';
import { localPhone, phoneLooksRight } from '@/lib/phone';

const card = 'rounded-3xl border border-gray-200/80 bg-white p-4 dark:border-border dark:bg-card sm:p-6';

/**
 * The learner's week, ready to send to a parent on WhatsApp, and the number the
 * Sunday report goes to. Every line comes from the learner's own results, so a
 * parent sees real progress, not a sales message.
 */
export default function ParentReportCard() {
  const [copied, setCopied] = useState(false);
  const query = useQuery({ queryKey: parentReportKeys.mine, queryFn: getMyParentReport, staleTime: 60_000 });
  const report = query.data;

  if (!report) return null;

  // A Pro feature: free learners see what it is and how to get it.
  if (!report.isPro) {
    return (
      <section aria-labelledby="parent-report-heading" className={card}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="parent-report-heading" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
            Weekly report for a parent
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand dark:bg-accent2-500/20 dark:text-accent2-300">
            <Crown className="h-3.5 w-3.5" aria-hidden /> Pro
          </span>
        </div>
        <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-muted-foreground">
          Every Sunday, a short WhatsApp report from your real results: the days you practised, your score, your most improved topic and
          what comes next.
        </p>
        <Button asChild className="mt-4 h-12 w-full rounded-2xl text-[15px] sm:w-auto sm:px-6">
          <Link href="/student/plan">See Pro plans</Link>
        </Button>
      </section>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-labelledby="parent-report-heading" className={card}>
      <h2 id="parent-report-heading" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">
        Report for a parent
      </h2>
      <SundayReport key={`${report.parent.whatsapp}${report.parent.on}`} parent={report.parent} />
      <h3 className="mt-5 text-sm font-semibold text-gray-950 dark:text-foreground">Or send this week yourself</h3>
      <p className="mt-2 whitespace-pre-wrap break-words rounded-2xl bg-[#e7fbe9] p-4 text-sm leading-6 text-gray-900 dark:bg-emerald-500/10 dark:text-foreground">
        {report.text.replace(/\*/g, '')}
      </p>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:flex">
        <Button asChild className="h-12 rounded-2xl bg-[#25D366] px-6 text-[15px] text-gray-950 hover:bg-[#1fb857]">
          <a
            href={report.whatsappUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackEvent({ event: 'share_sent', what: 'parent_report', channel: 'whatsapp' })}
          >
            <Send className="mr-2 h-4 w-4" aria-hidden /> Send on WhatsApp
          </a>
        </Button>
        <Button variant="outline" className="h-12 rounded-2xl px-6" onClick={copy}>
          {copied ? <Check className="mr-2 h-4 w-4" aria-hidden /> : <Copy className="mr-2 h-4 w-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy report'}
        </Button>
      </div>
    </section>
  );
}

function SundayReport({ parent }: { parent: ParentContact }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(!parent.whatsapp);
  const [phone, setPhone] = useState(localPhone(parent.whatsapp));
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: saveParentContact,
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: parentReportKeys.mine });
      setEditing(false);
      toast({ title: saved.on ? `Sunday reports go to ${localPhone(saved.whatsapp)}` : 'Sunday reports are off' });
    },
    onError: (error) => setProblem(error instanceof Error ? error.message : 'That did not save. Please try again.'),
  });

  if (editing) {
    return (
      <form
        className="mt-1"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!phoneLooksRight(phone)) return setProblem('Enter a WhatsApp number like 0803 123 4567.');
          setProblem(null);
          save.mutate({ whatsapp: phone.trim(), on: true });
        }}
      >
        <label htmlFor="parent-phone" className="block text-sm leading-6 text-gray-600 dark:text-muted-foreground">
          We send it every Sunday evening. Which WhatsApp number should get it? Ask your parent first.
        </label>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:flex">
          <Input
            id="parent-phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="0706 123 4567"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? 'parent-phone-problem' : undefined}
            className="h-12 rounded-2xl sm:max-w-xs"
          />
          <Button type="submit" disabled={save.isPending} className="h-12 rounded-2xl px-6">
            {save.isPending ? 'Saving…' : 'Save number'}
          </Button>
          {parent.whatsapp && (
            <Button type="button" variant="ghost" onClick={() => setEditing(false)} className="h-12 rounded-2xl px-4">
              Cancel
            </Button>
          )}
        </div>
        {problem && (
          <p id="parent-phone-problem" role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
            {problem}
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="mt-1">
      <p className="text-sm leading-6 text-gray-600 dark:text-muted-foreground">
        {parent.on ? (
          <>
            Goes to <span className="whitespace-nowrap font-semibold text-gray-950 dark:text-foreground">{localPhone(parent.whatsapp)}</span> every
            Sunday evening.
          </>
        ) : (
          'The Sunday report is off.'
        )}
      </p>
      <div className="-ml-3 flex flex-wrap">
        <Button variant="ghost" onClick={() => setEditing(true)} className="h-11 rounded-2xl px-3 text-brand dark:text-accent2-300">
          Change number
        </Button>
        <Button
          variant="ghost"
          disabled={save.isPending}
          onClick={() => save.mutate({ on: !parent.on })}
          className="h-11 rounded-2xl px-3 text-brand dark:text-accent2-300"
        >
          {parent.on ? 'Turn off' : 'Turn on'}
        </Button>
      </div>
      {problem && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {problem}
        </p>
      )}
    </div>
  );
}

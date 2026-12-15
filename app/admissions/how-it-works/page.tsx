import Link from 'next/link';
import { WhenOpen } from '@/components/admissions/launch';
import { BadgeCheck, ClipboardCheck, MessagesSquare, ShieldCheck, Sparkles, UserRound } from 'lucide-react';

export const metadata = { title: 'How it works' };

const steps = [
  { icon: UserRound, title: 'Add your results', body: "Enter your UTME score and subjects, your O'Level sittings (WAEC, NECO, NABTEB or GCE) and any Post-UTME score. You can update them at any time." },
  { icon: ClipboardCheck, title: 'Check a course', body: 'We compare your results with the published requirements for that course and session, one rule at a time, and tell you what is met, missing or not yet known.' },
  { icon: Sparkles, title: 'See your options', body: 'Recommendations group courses into Competitive, Reach and Alternative using past cut-offs. We never show a percentage chance, because nobody can honestly know one.' },
  { icon: MessagesSquare, title: 'Ask or book help', body: 'The admissions analyst answers questions using only our records and cites them. For a personal plan, book a session with an approved consultant.' },
];

const outcomes = [
  { name: 'Eligible', body: 'You meet every published requirement we have on record. It does not mean you will be admitted.' },
  { name: 'Not eligible', body: 'At least one requirement is not met, for example a missing UTME subject or a grade below the minimum.' },
  { name: 'Incomplete information', body: 'Something we need from you is missing, such as an O\'Level sitting or your UTME subjects.' },
  { name: 'Unable to verify', body: 'We do not have enough checked data for this course yet, so we will not guess.' },
];

export default function HowItWorksPage() {
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-brand p-6 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-accent2-400/30 blur-3xl" />
        <div className="relative">
          <h1 className="font-display text-3xl font-semibold tracking-tight">How DoLearnn Admissions works</h1>
          <p className="mt-3 max-w-2xl text-sm text-white/80 sm:text-base">
            We collect admission requirements, cut-off marks and screening formulas from official sources, label how far each one has been checked, and apply them to your results with clear rules you can follow.
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-gray-950 dark:text-foreground">Four steps</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-[20px] border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent2-100 text-brand dark:bg-accent2-500/20 dark:text-accent2-300">
                  <step.icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="text-xs font-medium text-gray-500">Step {index + 1}</span>
              </div>
              <h3 className="mt-3 font-display text-base font-semibold text-gray-950 dark:text-foreground">{step.title}</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-gray-950 dark:text-foreground">What an eligibility result means</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          {outcomes.map((outcome) => (
            <div key={outcome.name} className="rounded-[20px] border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card">
              <dt className="font-semibold text-gray-950 dark:text-foreground">{outcome.name}</dt>
              <dd className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">{outcome.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[20px] border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card">
          <BadgeCheck className="h-6 w-6 text-brand dark:text-accent2-300" aria-hidden />
          <h2 className="mt-2 font-display text-base font-semibold text-gray-950 dark:text-foreground">Where our data comes from</h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
            Institution websites and brochures, JAMB publications and official announcements. Every record keeps its source, the session it applies to, when it was collected and when it was last checked. If you spot something wrong, report it from your dashboard and the data team will review it.
          </p>
        </div>
        <div className="rounded-[20px] border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card">
          <ShieldCheck className="h-6 w-6 text-brand dark:text-accent2-300" aria-hidden />
          <h2 className="mt-2 font-display text-base font-semibold text-gray-950 dark:text-foreground">Your privacy</h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-muted-foreground">
            Your results are used only to give you these reports. You can download everything we hold or delete your admissions data at any time from your profile. Staff access to learner data is recorded in an audit log.
          </p>
        </div>
      </section>

      <div className="grid gap-2 sm:flex">
        <WhenOpen feature="account">
          <Link href="/admissions/dashboard/profile" className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-600">
            Add my results
          </Link>
        </WhenOpen>
        <Link href="/admissions/universities" className="inline-flex h-11 items-center justify-center rounded-xl border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-border dark:bg-card dark:text-foreground">
          Explore institutions
        </Link>
      </div>
    </div>
  );
}

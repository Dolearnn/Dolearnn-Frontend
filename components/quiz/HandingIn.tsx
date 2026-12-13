import { Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Shown from "Submit" until the server has the paper. The answers can no longer change. */
export default function HandingIn({
  exam,
  answered,
  total,
  waiting,
  sending,
  onTryNow,
}: {
  exam: boolean;
  answered: number;
  total: number;
  // At least one try has failed.
  waiting: boolean;
  sending: boolean;
  onTryNow: () => void;
}) {
  const noun = exam ? 'paper' : 'quiz';
  return (
    <div className={cn(exam && 'fixed inset-0 z-[60] flex items-center overflow-y-auto bg-gray-50 p-4 dark:bg-background')}>
      <section
        role="status"
        className="mx-auto w-full max-w-md rounded-3xl border border-gray-200/80 bg-white p-6 text-center dark:border-border dark:bg-card sm:p-8"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent2-50 text-accent2-700 dark:bg-accent2-500/20 dark:text-accent2-300">
          {waiting ? <ShieldCheck className="h-7 w-7" aria-hidden /> : <Loader2 className="h-7 w-7 animate-spin motion-reduce:animate-none" aria-hidden />}
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-gray-950 dark:text-foreground">
          {waiting ? `Your ${noun} is safe` : `Handing in your ${noun}`}
        </h1>
        <p className="mt-2 text-sm tabular-nums text-gray-600 dark:text-muted-foreground">
          {answered} of {total} questions answered
        </p>
        {waiting && (
          <>
            <p className="mt-3 text-sm leading-6 text-gray-700 dark:text-foreground/90">
              We could not reach DoLearnn, so your answers are kept on this device. We keep trying and will hand it in as soon as
              the network is back.
            </p>
            <p className="mt-2 text-sm leading-6 text-gray-700 dark:text-foreground/90">
              You can close this page. It is sent the next time you open DoLearnn on this device with network.
            </p>
            <Button className="mt-6 h-12 w-full rounded-2xl text-[15px]" onClick={onTryNow} disabled={sending}>
              {sending ? 'Trying…' : 'Try now'}
            </Button>
          </>
        )}
      </section>
    </div>
  );
}

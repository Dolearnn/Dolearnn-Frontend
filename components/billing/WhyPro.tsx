'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ClipboardCheck, Infinity as Unlimited, PlayCircle, Video } from 'lucide-react';
import { classLabel } from '@/components/classes/ClassCards';
import { sheetContent, stickyFooter } from '@/components/quiz/pills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { billingKeys, sendWhyPro, type MyBilling, type WhyProClick } from '@/lib/api/billing';
import { classKeys, getMyClasses } from '@/lib/api/classes';
import { naira } from '@/lib/money';
import { PRICING } from '@/lib/pricing';
import { classDay, classFor, type WhyProOffer } from '@/lib/why-pro';
import { cn } from '@/lib/utils';
import { useBilling } from './useBilling';

const REASONS = [
  { icon: Video, title: 'Live teacher', text: 'Two classes a week', tone: 'bg-brand text-white' },
  { icon: Unlimited, title: 'Unlimited practice', text: 'Quizzes and full JAMB papers', tone: 'bg-accent2-400 text-brand-700' },
  { icon: PlayCircle, title: 'Recordings', text: 'For any class you miss', tone: 'bg-amber-300 text-amber-950' },
  { icon: ClipboardCheck, title: 'Parent report', text: 'On WhatsApp every Sunday', tone: 'bg-sky-200 text-brand-700' },
];

let show: ((offer: WhyProOffer) => void) | null = null;

/** Opens the screen over whatever page is up. False when it is not there to open. */
export function openWhyPro(offer: WhyProOffer) {
  if (!show) return false;
  show(offer);
  return true;
}

/** Sits once in the signed-in layout. */
export default function WhyProHost() {
  const queryClient = useQueryClient();
  const [offer, setOffer] = useState<WhyProOffer | null>(null);

  useEffect(() => {
    show = (next) => {
      setOffer(next);
      // Once per moment: noted here at once, and on the server for their other devices.
      queryClient.setQueryData<MyBilling>(billingKeys.me, (billing) =>
        billing?.whyPro
          ? { ...billing, whyPro: { seen: [next.moment, ...billing.whyPro.seen], lastShownAt: new Date().toISOString() } }
          : billing,
      );
      sendWhyPro(next.moment);
    };
    return () => {
      show = null;
    };
  }, [queryClient]);

  if (!offer) return null;
  return <WhyPro offer={offer} onClose={() => setOffer(null)} />;
}

function WhyPro({ offer, onClose }: { offer: WhyProOffer; onClose: () => void }) {
  const billing = useBilling();
  const classes = useQuery({ queryKey: classKeys.mine, queryFn: getMyClasses, staleTime: 60_000 });

  const upcoming = classes.data?.upcoming ?? [];
  const taught = classFor(offer.subject, upcoming);
  const next = taught ?? classes.data?.next ?? null;
  const tryFree = Boolean(classes.data?.freeClass && next);

  const month = billing.data?.products.find((product) => product.product === 'PRO_MONTH');
  const price = month?.price ?? PRICING.proMonth;
  const aDay = Math.round(price / (month?.days ?? PRICING.proMonthDays) / 10) * 10;

  const press = (clicked: WhyProClick) => {
    sendWhyPro(offer.moment, clicked);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[92dvh] max-w-md gap-4', sheetContent)}>
        <div className="pr-6 text-left">
          <p className="text-sm font-semibold text-brand dark:text-accent2-300">Why Pro</p>
          <DialogTitle className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-tight text-gray-950 [text-wrap:balance] dark:text-foreground">
            {taught ? `${classLabel(taught)} is taught live on ${classDay(taught.startsAt)}` : offer.title}
          </DialogTitle>
          <DialogDescription className="mt-2 text-[15px] leading-6 text-gray-600 dark:text-muted-foreground">{offer.text}</DialogDescription>
        </div>

        <ul className="grid grid-cols-2 gap-2.5">
          {REASONS.map(({ icon: Icon, title, text, tone }) => (
            <li key={title} className="rounded-2xl bg-gray-50 p-3 dark:bg-white/5">
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tone)}>
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <p className="mt-2 text-sm font-semibold text-gray-950 dark:text-foreground">{title}</p>
              <p className="text-[13px] leading-5 text-gray-600 dark:text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>

        {next && (
          <p className="flex items-center gap-3 text-sm leading-5 text-gray-700 dark:text-foreground/90">
            <CalendarDays className="h-5 w-5 shrink-0 text-brand dark:text-accent2-300" aria-hidden />
            <span>
              Next class: <strong className="font-semibold text-gray-950 dark:text-foreground">{classLabel(next)}</strong>, {classDay(next.startsAt)}.
              {tryFree && ' Your first live class is free.'}
            </span>
          </p>
        )}

        <div className={stickyFooter}>
          <p className="text-gray-950 dark:text-foreground">
            <strong className="font-display text-2xl font-extrabold tabular-nums">{naira(price)}</strong>{' '}
            <span className="text-sm text-gray-600 dark:text-muted-foreground">a month, about {naira(aDay)} a day</span>
          </p>
          <div className={cn('mt-3 grid gap-2', tryFree && 'grid-cols-2')}>
            <Button asChild className="h-12 rounded-2xl px-3">
              <Link href="/student/plan" onClick={() => press('plans')}>
                See Pro plans
              </Link>
            </Button>
            {tryFree && (
              <Button asChild variant="outline" className="h-12 rounded-2xl px-3">
                <Link href={`/student/classes/${next!.id}`} onClick={() => press('free_class')}>
                  Try a class free
                </Link>
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onClose} className="col-span-full -mb-2 h-11 rounded-2xl text-gray-600 dark:text-muted-foreground">
              Not now
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

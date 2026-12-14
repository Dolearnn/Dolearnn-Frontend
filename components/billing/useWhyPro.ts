'use client';

import { useEffect, type RefObject } from 'react';
import type { WhyProOffer } from '@/lib/why-pro';
import { openWhyPro } from './WhyPro';

const SETTLE_MS = 2500;

/**
 * Opens the "Why Pro" screen for a moment that has come, once the learner has
 * had a look at the page. With `after`, it waits until that part is in view,
 * so it never covers a result before it has been read.
 */
export function useWhyPro(offer: WhyProOffer | null, after?: RefObject<HTMLElement | null>) {
  const moment = offer?.moment;
  useEffect(() => {
    if (!offer) return;
    let timer: number | undefined;
    const open = () => {
      // Never on top of something they opened themselves.
      if (document.visibilityState === 'hidden' || document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        timer = window.setTimeout(open, SETTLE_MS);
      } else openWhyPro(offer);
    };
    const start = () => {
      timer ??= window.setTimeout(open, SETTLE_MS);
    };

    const target = after?.current;
    if (!after) start();
    if (!target) return () => window.clearTimeout(timer);

    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && start(), { threshold: 0.5 });
    observer.observe(target);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
    // The same moment is the same offer, whatever else on the page refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment]);
}

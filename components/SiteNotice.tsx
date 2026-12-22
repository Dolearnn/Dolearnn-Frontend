'use client';

import { useEffect, useState } from 'react';
import { siteTroubled, watchTrouble } from '@/lib/api/trouble-signal';

/*
 * A line across the top while the server is answering 502, 503 or 504, so a
 * student sees what is happening instead of a page that quietly failed to
 * load. It appears only after a request has actually come back badly, and goes
 * again by itself on the first good answer, so nothing has to be switched on
 * or off by hand, and it costs no extra request.
 */
export default function SiteNotice() {
  const [troubled, setTroubled] = useState(false);

  // Read after mounting, so the server and the browser first render the same.
  useEffect(() => {
    setTroubled(siteTroubled());
    return watchTrouble(setTroubled);
  }, []);

  if (!troubled) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-[60] w-full bg-amber-400 px-4 py-2.5 text-center text-sm font-medium text-amber-950 shadow-sm"
    >
      DoLearnn is having trouble reaching its records just now. Your work is
      saved.{' '}
      <a href="/status" className="underline underline-offset-2">
        See what is happening
      </a>
    </div>
  );
}

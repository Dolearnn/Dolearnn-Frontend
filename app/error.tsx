'use client';

import { useEffect } from 'react';
import { FriendlyPage, friendlyButton } from '@/components/providers/BusyPage';

/** Shown when a page breaks, in place of the browser's bare error screen. */
export default function PageError({ error }: { error: Error }) {
  useEffect(() => console.error(error), [error]);

  return (
    <FriendlyPage title="This page did not open" text="Something went wrong on our side or with your network. Loading it again usually fixes it.">
      {/* A full load: a file of the page may be what failed to arrive. */}
      <button type="button" onClick={() => window.location.reload()} className={friendlyButton}>
        Load it again
      </button>
      <button type="button" onClick={() => window.location.assign('/')} className="mt-4 inline-block py-2 text-sm font-medium text-white/80 underline underline-offset-4">
        Go to the home page
      </button>
    </FriendlyPage>
  );
}

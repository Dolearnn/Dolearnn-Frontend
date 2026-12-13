'use client';

import { useEffect, useState } from 'react';
import { reportMessageTap } from '@/lib/api/messages';

/**
 * Buttons in our emails and WhatsApp messages carry ?m=<message id>. Counts the
 * tap, then takes it out of the address so a shared link is not counted again.
 */
export default function MessageTap() {
  // Read while rendering: a page may rewrite the address, or send the visitor to log in, as it starts.
  const [sendId] = useState(() => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('m')));

  useEffect(() => {
    if (!sendId || !/^[0-9a-f-]{36}$/i.test(sendId)) return;
    reportMessageTap(sendId);
    // After the router has started, so that it learns the new address too.
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      if (url.searchParams.get('m') !== sendId) return;
      url.searchParams.delete('m');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }, 0);
    return () => clearTimeout(timer);
  }, [sendId]);

  return null;
}

'use client';

import { useQueryClient, type Query } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BusyNote, BusyPage } from '@/components/providers/BusyPage';
import { spread, troubleOf, type Trouble } from '@/lib/api/busy';

// An open quiz keeps working without the server and says so itself. The rest
// are readable without any data.
const LEAVE_ALONE = /^\/($|login|register|forgot-password|reset-password|change-password|unsubscribe|status)|^\/student\/practice\/attempt\//;
const WAITS = [5, 10, 20, 30];

const onScreen = (query: Query) => query.getObserversCount() > 0;
const stuck = (query: Query) =>
  onScreen(query) && query.state.status === 'error' && query.state.data === undefined && troubleOf(query.state.error) !== null;

/**
 * When the site is too busy to send a page's data, shows a friendly page in its
 * place (or a note, if part of it loaded) and keeps trying until it is there.
 */
export default function BusyGate({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const [trouble, setTrouble] = useState<{ kind: Trouble; whole: boolean } | null>(null);
  const [tries, setTries] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [trying, setTrying] = useState(false);
  const tryingNow = useRef(false);
  const left = LEAVE_ALONE.test(pathname);

  const look = useCallback(() => {
    // While trying again, the page stays until the outcome is known.
    if (tryingNow.current) return;
    const queries = queryClient.getQueryCache().getAll();
    const failed = queries.filter(stuck);
    const whole = !queries.some((query) => onScreen(query) && query.state.data !== undefined);
    const kind = failed.length > 0 ? troubleOf(failed[0].state.error) : null;
    setTrouble((now) => (now?.kind === kind && now?.whole === whole ? now : kind && { kind, whole }));
  }, [queryClient]);

  useEffect(() => {
    let timer: number | undefined;
    // After the current update, as queries also change while a page is drawn.
    const soon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(look, 50);
    };
    soon();
    const stop = queryClient.getQueryCache().subscribe(soon);
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [queryClient, look]);

  const tryAgain = useCallback(async () => {
    if (tryingNow.current) return;
    tryingNow.current = true;
    setTrying(true);
    await queryClient.refetchQueries({ predicate: stuck }).catch(() => undefined);
    tryingNow.current = false;
    setTrying(false);
    setTries((count) => count + 1);
    look();
  }, [queryClient, look]);

  const waiting = trouble !== null && !left;
  useEffect(() => {
    if (!waiting) setTries(0);
  }, [waiting]);
  useEffect(() => {
    if (!waiting || trying) return;
    const at = Date.now() + spread(WAITS[Math.min(tries, WAITS.length - 1)] * 1000);
    const tick = () => {
      const rest = Math.ceil((at - Date.now()) / 1000);
      setSeconds(Math.max(0, rest));
      if (rest <= 0) void tryAgain();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [waiting, trying, tries, tryAgain]);

  const shown = waiting ? trouble : null;
  const props = { trying, seconds, onRetry: () => void tryAgain() };
  return (
    <>
      {/* Kept alive underneath: it is what asks for the data again. */}
      <div className={shown?.whole ? 'hidden' : 'contents'}>{children}</div>
      {shown && (shown.whole ? <BusyPage kind={shown.kind} {...props} /> : <BusyNote kind={shown.kind} {...props} />)}
    </>
  );
}

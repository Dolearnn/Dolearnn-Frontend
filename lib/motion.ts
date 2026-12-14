'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getAuthUser } from '@/lib/api/auth-storage';

// Animations are short, use only movement and fading, and can be turned off in
// the account menu. A phone set to "reduce motion" never shows them.
const OFF_KEY = 'dolearn.animations';
const SEEN_KEY = 'dolearn.moments-seen';
const SEEN_KEPT = 80;
const REDUCED = '(prefers-reduced-motion: reduce)';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  const query = window.matchMedia(REDUCED);
  listeners.add(listener);
  window.addEventListener('storage', listener);
  query.addEventListener?.('change', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
    query.removeEventListener?.('change', listener);
  };
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be full or blocked; the animation simply may play again.
  }
}

const phoneReducesMotion = () => window.matchMedia(REDUCED).matches;

/** Whether to animate, whether the phone itself says no, and the switch. */
export function useAnimations() {
  const reduced = useSyncExternalStore(subscribe, phoneReducesMotion, () => false);
  const switchedOn = useSyncExternalStore(subscribe, () => read(OFF_KEY) !== 'off', () => true);
  const setOn = useCallback((on: boolean) => {
    write(OFF_KEY, on ? 'on' : 'off');
    listeners.forEach((listener) => listener());
  }, []);
  return { on: switchedOn && !reduced, switchedOn, reduced, setOn };
}

function seenMoments(): string[] {
  try {
    const list: unknown = JSON.parse(read(SEEN_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function markSeen(moment: string) {
  const list = seenMoments();
  if (!list.includes(moment)) write(SEEN_KEY, JSON.stringify([...list, moment].slice(-SEEN_KEPT)));
}

export type Phase = 'still' | 'waiting' | 'play';

/**
 * Plays a moment once for each learner on this device, and only when they can see it.
 * `still`: show the finished state. `waiting`: not on screen yet. `play`: go.
 */
export function useMoment<T extends HTMLElement>(moment: string | null) {
  const ref = useRef<T>(null);
  const { on } = useAnimations();
  const [phase, setPhase] = useState<Phase>('still');

  // Before the screen is painted, so the finished state never flashes first.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!moment || !on || !element) return;
    // Brothers and sisters share phones, so each account has its own moments.
    const key = `${getAuthUser()?.id ?? 'guest'}:${moment}`;
    if (seenMoments().includes(key)) return;
    const play = () => {
      markSeen(key);
      setPhase('play');
    };
    if (typeof IntersectionObserver === 'undefined') {
      play();
      return;
    }
    setPhase('waiting');
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        play();
      },
      // The phone's bottom menu covers the last part of the screen.
      { threshold: 0.6, rootMargin: '0px 0px -88px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [moment, on]);

  return { ref, phase: on ? phase : ('still' as Phase) };
}

/** True once `phase` has been playing for `ms`; straight away when nothing plays. */
export function useAfter(phase: Phase, ms: number) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (phase !== 'play') return;
    const timer = window.setTimeout(() => setDone(true), ms);
    return () => window.clearTimeout(timer);
  }, [phase, ms]);
  return phase === 'still' || done;
}

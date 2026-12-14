'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EyeOff, Loader2, Medal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { getAuthToken } from '@/lib/api/auth-storage';
import { dailyKeys, getDailyLeaderboard, setDailyNickname, suggestDailyNickname, type DailyBoardRow } from '@/lib/api/daily';
import { setLeaderboardPrivacy } from '@/lib/api/quiz';
import { useMoment } from '@/lib/motion';
import { cn } from '@/lib/utils';

const MEDALS = ['text-amber-500', 'text-slate-400', 'text-orange-700'];

function Row({ row, period, moment = null }: { row: DailyBoardRow; period: 'today' | 'week'; moment?: string | null }) {
  // Straight after playing, the learner's own row slides up into its place.
  const { ref, phase } = useMoment<HTMLLIElement>(row.isMe ? moment : null);
  return (
    <li
      ref={ref}
      className={cn(
        'flex min-h-12 items-center gap-3 px-4 py-2.5 text-sm',
        row.isMe && 'bg-accent2-50 dark:bg-accent2-500/10',
        phase === 'waiting' && 'opacity-0',
        phase === 'play' && 'rank-in relative z-10',
      )}
    >
      <span className="flex w-7 shrink-0 justify-center font-display font-bold tabular-nums text-gray-400 dark:text-muted-foreground">
        {row.rank <= 3 ? <Medal className={cn('h-5 w-5', MEDALS[row.rank - 1])} aria-label={`Rank ${row.rank}`} /> : row.rank}
      </span>
      <span className="min-w-0 flex-1 truncate font-medium text-gray-900 dark:text-foreground">
        {row.name}
        {row.isMe ? ' (you)' : ''}
      </span>
      {period === 'week' && (
        <span className="shrink-0 text-xs tabular-nums text-gray-500 dark:text-muted-foreground">
          {row.days} {row.days === 1 ? 'day' : 'days'}
        </span>
      )}
      <span className="w-12 shrink-0 text-right font-display text-base font-bold tabular-nums text-gray-950 dark:text-foreground">{row.score}</span>
    </li>
  );
}

function Nickname({ current }: { current: string | null }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(current ?? '');
  const save = useMutation({
    mutationFn: () => setDailyNickname(value),
    onError: () => void suggestion.refetch(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: dailyKeys.leaderboard });
      setEditing(false);
    },
  });
  // A free nickname offered up front, and a fresh one each time a save fails,
  // so nobody is left guessing what will be accepted.
  const suggestion = useQuery({
    queryKey: ['daily', 'nickname-suggestion'],
    queryFn: suggestDailyNickname,
    enabled: !current || editing,
    staleTime: Infinity,
    gcTime: 0,
  });
  const suggested = suggestion.data?.nickname ?? null;
  const useSuggestion = () => {
    if (!suggested) return;
    setValue(suggested);
    save.reset();
  };

  if (current && !editing) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 text-sm text-gray-700 dark:border-border dark:text-foreground/90">
        <span className="min-w-0 truncate">
          Playing as <strong className="font-semibold">{current}</strong>
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-10 rounded-full"
          onClick={() => {
            setValue(current);
            setEditing(true);
          }}
        >
          Change
        </Button>
      </div>
    );
  }

  return (
    <form
      className="border-t border-gray-100 px-4 py-3 dark:border-border"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <label htmlFor="daily-nickname" className="text-sm font-medium text-gray-900 dark:text-foreground">
        {current ? 'Change your nickname' : 'Choose a nickname for the leaderboard'}
      </label>
      <div className="mt-2 flex gap-2">
        <Input
          id="daily-nickname"
          value={value}
          maxLength={20}
          autoComplete="off"
          placeholder="e.g. MathsKing_07"
          aria-describedby="daily-nickname-help"
          className="h-11 rounded-xl"
          onChange={(event) => setValue(event.target.value)}
        />
        <Button type="submit" className="h-11 rounded-xl px-5" disabled={save.isPending || value.trim().length < 3}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
        {current && (
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        )}
      </div>
      <p id="daily-nickname-help" className="mt-2 text-xs text-gray-500 dark:text-muted-foreground">
        3 to 20 letters, numbers or underscores. Don&apos;t use your real name.
      </p>
      {save.isError && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {save.error instanceof Error ? save.error.message : 'Your nickname could not be saved. Please try again.'}
        </p>
      )}
      {suggested && suggested !== value && (
        <p className="mt-2 text-sm text-gray-700 dark:text-foreground/90">
          {save.isError ? 'This one is free: ' : 'Not sure? Try '}
          <button
            type="button"
            onClick={useSuggestion}
            className="inline-flex min-h-9 items-center rounded-full bg-accent2-50 px-3 font-semibold text-brand hover:bg-accent2-100 dark:bg-accent2-500/10 dark:text-accent2-400"
          >
            {suggested}
          </button>
        </p>
      )}
    </form>
  );
}

/** The one leaderboard: today's Daily and this week's running total. */
export default function DailyLeaderboard({ className, playedNumber }: { className?: string; playedNumber?: number }) {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState<'today' | 'week'>('today');
  const query = useQuery({ queryKey: dailyKeys.leaderboard, queryFn: getDailyLeaderboard, staleTime: 30_000 });
  const privacy = useMutation({
    mutationFn: (hidden: boolean) => setLeaderboardPrivacy(null, hidden),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dailyKeys.leaderboard }),
  });

  if (query.isLoading) {
    return (
      <div
        role="status"
        className={cn('flex h-40 items-center justify-center gap-2 rounded-3xl border border-gray-200/80 bg-white text-sm font-medium text-gray-600 dark:border-border dark:bg-card dark:text-muted-foreground', className)}
      >
        <Loader2 className="h-5 w-5 animate-spin text-brand dark:text-accent2-400" aria-hidden />
        Loading the leaderboard…
      </div>
    );
  }
  if (query.isError || !query.data) {
    return <p className={cn('text-sm text-gray-500 dark:text-muted-foreground', className)}>The leaderboard could not load. Refresh to try again.</p>;
  }

  const data = query.data;
  const board = data[period];
  const moment = playedNumber && period === 'today' ? `daily-row:${playedNumber}` : null;
  const meOutsideTop = board.me && !board.top.some((row) => row.isMe);

  return (
    <section className={cn('overflow-hidden rounded-3xl border border-gray-200/80 bg-white dark:border-border dark:bg-card', className)} aria-labelledby="daily-board-title">
      <div className="flex items-center justify-between gap-3 p-4">
        <h2 id="daily-board-title" className="font-display text-lg font-bold text-gray-950 dark:text-foreground">Leaderboard</h2>
        <div className="grid grid-cols-2 rounded-full bg-gray-100 p-1 text-sm dark:bg-white/5" role="tablist" aria-label="Leaderboard period">
          {(
            [
              ['today', 'Today'],
              ['week', 'This week'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={period === value}
              onClick={() => setPeriod(value)}
              className={cn(
                'min-h-9 whitespace-nowrap rounded-full px-3.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                period === value
                  ? 'bg-white text-gray-950 shadow-sm dark:bg-accent2-500 dark:text-brand'
                  : 'text-gray-600 dark:text-muted-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {data.canHide && !data.nickname && <Nickname key="choose" current={null} />}

      {board.top.length === 0 ? (
        <p className="border-t border-gray-100 p-8 text-center text-sm text-gray-500 dark:border-border dark:text-muted-foreground">
          No scores yet. Be the first on the board.
        </p>
      ) : (
        <ol className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
          {board.top.map((row) => (
            <Row key={`${row.rank}-${row.name}`} row={row} period={period} moment={moment} />
          ))}
          {meOutsideTop && board.me && <Row row={board.me} period={period} moment={moment} />}
        </ol>
      )}

      {data.yesterday.length > 0 && (
        <p className="border-t border-gray-100 px-4 py-3 text-sm text-gray-600 dark:border-border dark:text-muted-foreground">
          <span className="font-medium text-gray-900 dark:text-foreground">Yesterday&apos;s top 3:</span>{' '}
          {data.yesterday.map((row) => `${row.name} (${row.score})`).join(', ')}
        </p>
      )}

      {data.canHide && data.nickname && <Nickname key={data.nickname} current={data.nickname} />}

      {!data.canHide && !getAuthToken() && (
        <p className="border-t border-gray-100 px-4 py-3 text-sm text-gray-600 dark:border-border dark:text-muted-foreground">
          <Link href="/register" className="font-semibold text-brand underline-offset-2 hover:underline dark:text-accent2-400">
            Create a free account
          </Link>{' '}
          or{' '}
          <Link href="/login" className="font-semibold text-brand underline-offset-2 hover:underline dark:text-accent2-400">
            log in
          </Link>{' '}
          to pick your nickname and join the leaderboard.
        </p>
      )}

      {data.canHide && (
        <label className="flex items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 text-sm text-gray-700 dark:border-border dark:text-foreground/90">
          <span className="flex items-center gap-2">
            <EyeOff className="h-4 w-4" aria-hidden /> Hide my nickname
          </span>
          <Switch checked={data.hidden} disabled={privacy.isPending} onCheckedChange={(hidden) => privacy.mutate(hidden)} />
        </label>
      )}
    </section>
  );
}

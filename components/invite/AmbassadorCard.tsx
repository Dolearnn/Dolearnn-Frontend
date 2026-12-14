'use client';

import { useState } from 'react';
import { Award, Check, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { getAuthUser } from '@/lib/api/auth-storage';
import type { AmbassadorView } from '@/lib/api/invites';
import { drawCertificate } from '@/lib/certificate';
import { cn } from '@/lib/utils';

const FIRST_SHOWN = 10;
const card = 'rounded-3xl border border-gray-200/80 bg-white p-5 dark:border-border dark:bg-card sm:p-6';
const heading = 'font-display text-lg font-bold text-gray-950 dark:text-foreground';

const longDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
const shortDate = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });

function Certificate({ school, reward }: { school: string; reward: AmbassadorView['rewards'][number] }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const blob = await drawCertificate({
        name: getAuthUser()?.name ?? 'DoLearnn Ambassador',
        school,
        friends: reward.friends,
        date: longDate(reward.earnedAt),
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `dolearnn-ambassador-${reward.friends}-friends.png`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      toast({ title: 'Could not make the certificate', description: 'Check your connection and try again.', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" className="h-11 rounded-2xl px-4" disabled={busy} onClick={download}>
      {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Download className="mr-2 h-4 w-4" aria-hidden />}
      Certificate
    </Button>
  );
}

/** For ambassadors, on their Invite page: how close the next reward is, who joined and who paid. */
export default function AmbassadorCard({ ambassador }: { ambassador: AmbassadorView }) {
  const [all, setAll] = useState(false);
  const { friends, rewards, paying, perReward, toNext } = ambassador;
  const shown = all ? friends : friends.slice(0, FIRST_SHOWN);

  return (
    <>
      <section aria-labelledby="ambassador-title" className={card}>
        <h2 id="ambassador-title" className={cn(heading, 'flex items-center gap-2')}>
          <Award className="h-5 w-5 shrink-0 text-brand dark:text-accent2-400" aria-hidden /> Ambassador, {ambassador.school}
        </h2>
        <p className="mt-3 text-[15px] leading-6 text-gray-700 dark:text-foreground/85">
          <strong className="font-display text-3xl font-extrabold tabular-nums text-gray-950 dark:text-foreground">{paying}</strong> paying{' '}
          {paying === 1 ? 'friend' : 'friends'}. {toNext} more for {rewards.length > 0 ? 'your next' : 'your'} airtime and certificate.
        </p>
        <div
          role="progressbar"
          aria-label="Friends towards the next reward"
          aria-valuemin={0}
          aria-valuemax={perReward}
          aria-valuenow={perReward - toNext}
          className="mt-3 h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
        >
          <div className="h-full rounded-full bg-accent2-500" style={{ width: `${((perReward - toNext) / perReward) * 100}%` }} />
        </div>
        {rewards.length > 0 && (
          <ul className="mt-4 divide-y divide-gray-100 border-t border-gray-100 dark:divide-border dark:border-border">
            {rewards.map((reward) => (
              <li key={reward.number} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 text-sm">
                  <span className="block font-semibold text-gray-950 dark:text-foreground">{reward.friends} friends</span>
                  <span className="block text-gray-600 dark:text-muted-foreground">
                    {reward.airtimeSentAt ? `Airtime sent ${shortDate(reward.airtimeSentAt)}` : 'Airtime is on its way'}
                  </span>
                </span>
                <Certificate school={ambassador.school} reward={reward} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="friends-title" className={card}>
        <h2 id="friends-title" className={heading}>
          Your friends
        </h2>
        {friends.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-muted-foreground">No one has joined with your link yet. Send it to your class group to start.</p>
        ) : (
          <>
            <ul className="mt-1 divide-y divide-gray-100 dark:divide-border">
              {shown.map((friend) => (
                <li key={friend.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-gray-950 dark:text-foreground">{friend.name}</span>
                    <span className="block text-sm text-gray-500 dark:text-muted-foreground">Joined {shortDate(friend.joinedAt)}</span>
                  </span>
                  {friend.paid ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent2-100 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:bg-accent2-500/15 dark:text-accent2-300">
                      <Check className="h-3.5 w-3.5" aria-hidden /> Paid
                    </span>
                  ) : (
                    <span className="shrink-0 text-sm text-gray-500 dark:text-muted-foreground">Not paid yet</span>
                  )}
                </li>
              ))}
            </ul>
            {!all && friends.length > FIRST_SHOWN && (
              <Button type="button" variant="ghost" className="mt-1 h-11 w-full rounded-2xl" onClick={() => setAll(true)}>
                Show all {friends.length}
              </Button>
            )}
          </>
        )}
      </section>
    </>
  );
}

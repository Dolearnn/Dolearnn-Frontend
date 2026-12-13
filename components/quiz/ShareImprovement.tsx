'use client';

import { useCallback } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getAuthUser } from '@/lib/api/auth-storage';
import { drawImprovementCard } from '@/lib/share-card';
import ShareCard from './ShareCard';

/** A smaller gain can be luck on a few questions, so it gets no card. */
export const SHAREABLE_GAIN = 10;

/** "Algebra 31% → 74%", as a picture to send to friends. */
export default function ShareImprovement({ topic, before, after }: { topic: string; before: number; after: number }) {
  const draw = useCallback(
    (link: string) => drawImprovementCard({ topic, before, after, firstName: getAuthUser()?.name?.split(' ')[0] || 'I', link }),
    [topic, before, after],
  );

  return (
    <ShareCard
      kind="improvement_card"
      title="Share your improvement"
      description={`You earned this: up ${after - before} points.`}
      alt={`${topic}: ${before}% before, ${after}% now`}
      fileName={`dolearnn-${before}-to-${after}.jpg`}
      message={(link) => `I moved from ${before}% to ${after}% in ${topic} on DoLearnn 📈 Find your weak topics too, free to start: ${link}`}
      draw={draw}
    >
      <Button className="mt-4 h-12 w-full rounded-2xl px-6 text-[15px] sm:w-auto">
        <Share2 className="mr-2 h-4 w-4" aria-hidden /> Share your improvement
      </Button>
    </ShareCard>
  );
}

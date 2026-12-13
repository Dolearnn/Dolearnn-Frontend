import { FLAGS } from '@/components/admin/StudentsToWatch';
import type { FlagType } from '@/lib/api/watch';
import { cn } from '@/lib/utils';

export default function FlagPill({ type }: { type: FlagType }) {
  return (
    <span
      className={cn(
        'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold',
        type === 'LOCKED_OUT'
          ? 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'
          : 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
      )}
    >
      {FLAGS[type].label}
    </span>
  );
}

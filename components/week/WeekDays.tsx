import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Monday to Sunday, with a tick on each day practised. */
export default function WeekDays({ days, today, className }: { days: boolean[]; today: number; className?: string }) {
  return (
    <ol className={cn('grid grid-cols-7 gap-1', className)} aria-label="Days practised this week">
      {DAYS.map((name, index) => (
        <li key={name} className="flex flex-col items-center gap-1.5">
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full',
              days[index]
                ? 'bg-accent2-400 text-brand-700'
                : index === today
                  ? 'border-2 border-dashed border-brand/40 dark:border-accent2-400/60'
                  : 'bg-gray-100 dark:bg-white/10',
            )}
          >
            {days[index] && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}
          </span>
          <span
            aria-hidden
            className={cn(
              'text-xs',
              index === today ? 'font-bold text-gray-950 dark:text-foreground' : 'text-gray-500 dark:text-muted-foreground',
            )}
          >
            {name[0]}
          </span>
          <span className="sr-only">
            {name}
            {index === today ? ' (today)' : ''}: {days[index] ? 'practised' : index > today ? 'still to come' : 'no practice'}
          </span>
        </li>
      ))}
    </ol>
  );
}

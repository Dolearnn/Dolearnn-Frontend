import { PLAN_LABELS, type PersonPlan } from '@/lib/api/people';
import { cn } from '@/lib/utils';

const COLOURS: Record<PersonPlan, string> = {
  PRO: 'bg-brand text-white dark:bg-accent2-500 dark:text-brand',
  FREE: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-foreground',
  EXPIRED: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
  LEAD: 'border border-gray-300 text-gray-600 dark:border-white/20 dark:text-muted-foreground',
  ARCHIVED: 'border border-gray-200 text-gray-500 dark:border-white/10 dark:text-muted-foreground',
};

export default function PlanPill({ plan }: { plan: PersonPlan }) {
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', COLOURS[plan])}>{PLAN_LABELS[plan]}</span>;
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

type Tab = { href: string; label: string };

export const TUTOR_TABS: Tab[] = [
  { href: '/student/classes', label: 'Live classes' },
  { href: '/student/tutor', label: 'Get a tutor' },
  { href: '/student/sessions', label: 'Sessions' },
  { href: '/student/payments', label: 'Payments' },
  { href: '/student/reports', label: 'Reports' },
];

export const ADMIN_TABS = {
  teaching: [
    { href: '/admin/teaching/classes', label: 'Live classes' },
    { href: '/admin/teaching/teachers', label: 'Teachers' },
    { href: '/admin/teaching/sessions', label: '1-to-1 sessions' },
  ],
  growth: [
    { href: '/admin/growth/events', label: 'Live events' },
    { href: '/admin/growth/ambassadors', label: 'Ambassadors' },
    { href: '/admin/growth/codes', label: 'Pro codes' },
  ],
  content: [
    { href: '/admin/content/questions', label: 'Question bank' },
    { href: '/admin/content/daily', label: 'Daily quiz' },
  ],
  insights: [
    { href: '/admin/insights/impact', label: 'Impact' },
    { href: '/admin/insights/reports', label: 'Monthly report' },
    { href: '/admin/insights/ai', label: 'AI spending' },
    { href: '/admin/insights/health', label: 'Site health' },
  ],
} satisfies Record<string, Tab[]>;

const SECTIONS: Array<{ name: string; tabs: Tab[] }> = [
  { name: 'Classes and tutoring', tabs: TUTOR_TABS },
  { name: 'Teaching', tabs: ADMIN_TABS.teaching },
  { name: 'Growth', tabs: ADMIN_TABS.growth },
  { name: 'Content', tabs: ADMIN_TABS.content },
  { name: 'Insights', tabs: ADMIN_TABS.insights },
];

const within = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** The tab a page belongs to: the closest match, as one tab can sit under another. */
export function tabFor(path: string) {
  return SECTIONS.flatMap((section) => section.tabs)
    .filter((tab) => within(path, tab.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

/** Pages that share one menu item; these tabs move between them. */
export default function SectionTabs() {
  const current = tabFor(usePathname());
  const section = current && SECTIONS.find(({ tabs }) => tabs.includes(current));
  if (!section) return null;

  return (
    <nav aria-label={section.name} className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
      <ul className="flex w-max gap-1 rounded-full border border-gray-200/80 bg-white p-1 text-sm dark:border-border dark:bg-card">
        {section.tabs.map((tab) => {
          const active = tab === current;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-[44px] items-center whitespace-nowrap rounded-full px-4 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand'
                    : 'text-gray-600 hover:text-brand dark:text-muted-foreground',
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

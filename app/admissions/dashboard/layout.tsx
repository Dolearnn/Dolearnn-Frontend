'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RequireSignIn } from '@/components/admissions/auth';
import { cn } from '@/lib/utils';

const tabs = [
  { href: '/admissions/dashboard', label: 'Overview', exact: true },
  { href: '/admissions/dashboard/profile', label: 'My results' },
  { href: '/admissions/dashboard/recommendations', label: 'Recommendations' },
  { href: '/admissions/dashboard/eligibility', label: 'Eligibility' },
  { href: '/admissions/dashboard/analyst', label: 'Analyst' },
  { href: '/admissions/dashboard/saved', label: 'Saved' },
  { href: '/admissions/dashboard/consultations', label: 'Consultations' },
  { href: '/admissions/dashboard/notifications', label: 'Alerts' },
  { href: '/admissions/dashboard/support', label: 'Help' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const raw = usePathname() || '/admissions/dashboard';
  const pathname = raw.startsWith('/admissions') ? raw : `/admissions${raw}`;
  return (
    <RequireSignIn>
      <nav aria-label="My admissions" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] print:hidden sm:mx-0 sm:flex-wrap sm:px-0">
        {tabs.map((tab) => {
          const active = tab.exact ? pathname === tab.href : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[44px] flex-none items-center rounded-full px-4 text-sm font-semibold transition',
                active ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand' : 'bg-white text-gray-700 ring-1 ring-inset ring-gray-200 hover:ring-brand/40 dark:bg-card dark:text-foreground dark:ring-border',
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </RequireSignIn>
  );
}

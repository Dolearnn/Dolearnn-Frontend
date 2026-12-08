'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { RequireSignIn, useCapabilities } from '@/components/admissions/auth';
import { EmptyState, LoadingCards } from '@/components/admissions/ui';
import { staffRoleLabel } from '@/lib/admissions';
import { cn } from '@/lib/utils';

/** Console sections and the permission each one needs (see backend access.ts). */
const manageNav = [
  { href: '/admissions/manage', label: 'Overview', permission: 'analytics.read', exact: true },
  { href: '/admissions/manage/institutions', label: 'Institutions', permission: 'data.read' },
  { href: '/admissions/manage/courses', label: 'Courses', permission: 'data.read' },
  { href: '/admissions/manage/cutoffs', label: 'Cut-offs', permission: 'data.read' },
  { href: '/admissions/manage/verification', label: 'Verification', permission: 'data.read' },
  { href: '/admissions/manage/announcements', label: 'Announcements', permission: 'data.read' },
  { href: '/admissions/manage/import', label: 'Import and export', permission: 'data.write' },
  { href: '/admissions/manage/consultants', label: 'Consultants', permission: 'consultants.manage' },
  { href: '/admissions/manage/bookings', label: 'Bookings', permission: 'bookings.manage' },
  { href: '/admissions/manage/students', label: 'Learners', permission: 'students.read' },
  { href: '/admissions/manage/tickets', label: 'Tickets', permission: 'tickets.manage' },
  { href: '/admissions/manage/settings', label: 'Settings', permission: 'analytics.read' },
  { href: '/admissions/manage/audit', label: 'Audit log', permission: 'audit.read' },
];

export default function ManageLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSignIn reason="The admissions console is for DoLearnn staff.">
      <Console>{children}</Console>
    </RequireSignIn>
  );
}

function Console({ children }: { children: React.ReactNode }) {
  const raw = usePathname() || '/admissions/manage';
  const pathname = raw.startsWith('/admissions') ? raw : `/admissions${raw}`;
  const { data, isLoading } = useCapabilities();

  if (isLoading) return <LoadingCards count={3} />;
  if (!data?.staffRole)
    return (
      <EmptyState icon={ShieldAlert} title="You do not have access to the console">
        Ask an admissions super admin to give your account a staff role.
      </EmptyState>
    );

  const items = manageNav.filter((item) => data.permissions.includes(item.permission));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-gray-500 dark:text-muted-foreground">Admissions console · {staffRoleLabel[data.staffRole] ?? data.staffRole}</p>
      </div>
      <nav aria-label="Console" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[44px] flex-none items-center rounded-full px-4 text-sm font-semibold transition',
                active ? 'bg-brand text-white dark:bg-accent2-500 dark:text-brand' : 'bg-white text-gray-700 ring-1 ring-inset ring-gray-200 hover:ring-brand/40 dark:bg-card dark:text-foreground dark:ring-border',
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}

'use client';

import { usePathname } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { RequireSignIn, useCapabilities } from '@/components/admissions/auth';
import { EmptyState, LoadingCards, NavTabs } from '@/components/admissions/ui';
import { staffRoleLabel } from '@/lib/admissions';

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
  { href: '/admissions/manage/sign-ups', label: 'Sign-ups', permission: 'students.read' },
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
      <p className="mb-2 text-xs font-medium text-gray-500 dark:text-muted-foreground">Admissions console, signed in as {(staffRoleLabel[data.staffRole] ?? data.staffRole).toLowerCase()}</p>
      <NavTabs items={items} pathname={pathname} label="Console" />
      {children}
    </div>
  );
}

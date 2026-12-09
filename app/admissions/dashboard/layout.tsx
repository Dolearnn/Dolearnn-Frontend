'use client';

import { usePathname } from 'next/navigation';
import { RequireSignIn } from '@/components/admissions/auth';
import { NavTabs } from '@/components/admissions/ui';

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
      <NavTabs items={tabs} pathname={pathname} label="My admissions" />
      {children}
    </RequireSignIn>
  );
}

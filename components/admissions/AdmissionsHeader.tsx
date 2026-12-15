'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Menu, Settings2, X } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useAdmissionsUser, useCapabilities } from '@/components/admissions/auth';
import { useLaunch, type Feature } from '@/components/admissions/launch';
import { registerHref, signInHref } from '@/lib/admissions';
import { cn } from '@/lib/utils';

const allLinks: Array<{ href: string; label: string; feature: Feature; wide?: boolean }> = [
  { href: '/admissions/universities', label: 'Universities', feature: 'directory' },
  { href: '/admissions/courses', label: 'Courses', feature: 'directory' },
  { href: '/admissions/requirements', label: 'Requirements', feature: 'directory' },
  { href: '/admissions/cut-off-marks', label: 'Cut-off marks', feature: 'tools' },
  { href: '/admissions/consult', label: 'Advisers', feature: 'advisers' },
  { href: '/admissions/how-it-works', label: 'How it works', feature: 'directory', wide: true },
];

function normalise(pathname: string) {
  return pathname.startsWith('/admissions') ? pathname : `/admissions${pathname === '/' ? '' : pathname}`;
}

export function AdmissionsHeader() {
  const pathname = normalise(usePathname() || '/admissions');
  const { ready, user } = useAdmissionsUser();
  const { data: caps } = useCapabilities();
  const [open, setOpen] = useState(false);
  const launch = useLaunch();
  const links = allLinks.filter((link) => launch.can(link.feature));
  // Before accounts open (step A), learners get "Tell me when it opens" instead of sign-in.
  const accounts = launch.can('account');
  const isStaff = Boolean(caps?.staffRole);
  const isConsultant = caps?.consultant?.status === 'APPROVED' || caps?.consultant?.status === 'PENDING';

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/60 bg-white/85 backdrop-blur-xl backdrop-saturate-150 print:hidden dark:border-border dark:bg-background/85">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
        <Link href="/admissions" aria-label="DoLearnn Admissions home" className="flex min-h-[44px] items-center gap-2">
          <Logo size="sm" />
          <span className="rounded-md bg-accent2-100/80 px-1.5 py-0.5 text-[11px] font-semibold leading-4 text-brand dark:bg-accent2-500/20 dark:text-accent2-300">Admissions</span>
        </Link>

        <nav aria-label="Admissions" className="hidden items-center gap-0.5 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium transition-colors',
                link.wide && 'hidden xl:block',
                active(link.href) ? 'bg-gray-100 text-brand dark:bg-muted dark:text-accent2-300' : 'text-gray-600 hover:text-brand dark:text-muted-foreground dark:hover:text-foreground',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-1.5 lg:flex">
          {!accounts ? (
            <Link href="/admissions#notify" className="inline-flex h-9 items-center whitespace-nowrap rounded-[10px] bg-brand px-3.5 text-[13.5px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-600 active:scale-[0.97]">
              Tell me when it opens
            </Link>
          ) : ready && user ? (
            <>
              {isStaff && (
                <Link href="/admissions/manage" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13.5px] font-medium text-gray-700 hover:bg-gray-100 hover:text-brand dark:text-foreground dark:hover:bg-muted">
                  <Settings2 className="h-4 w-4" aria-hidden /> Console
                </Link>
              )}
              <Link href="/admissions/dashboard" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-brand px-3.5 text-[13.5px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-600 active:scale-[0.97] dark:bg-accent2-500 dark:text-brand">
                <LayoutDashboard className="h-4 w-4" aria-hidden /> My admissions
              </Link>
            </>
          ) : (
            <>
              <Link href={signInHref(pathname)} className="inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2.5 text-[13.5px] font-medium text-gray-700 hover:bg-gray-100 hover:text-brand dark:text-foreground dark:hover:bg-muted">
                Sign in
              </Link>
              <Link href={registerHref('/admissions/dashboard/profile')} className="inline-flex h-9 items-center whitespace-nowrap rounded-[10px] bg-brand px-3.5 text-[13.5px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-brand-600 active:scale-[0.97]">
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-gray-700 transition-colors hover:bg-gray-100 dark:text-foreground dark:hover:bg-muted lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-[22px] w-[22px]" /> : <Menu className="h-[22px] w-[22px]" />}
        </button>
      </div>

      {open && (
        <nav aria-label="Admissions menu" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-gray-200/60 bg-white px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-1 dark:border-border dark:bg-background lg:hidden">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn('flex min-h-[48px] items-center border-b border-gray-100 text-[15px] font-medium dark:border-border', active(link.href) ? 'text-brand dark:text-accent2-300' : 'text-gray-700 dark:text-foreground')}
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-4 grid gap-2">
            {!accounts ? (
              <Link href="/admissions#notify" className="flex h-11 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white">
                Tell me when it opens
              </Link>
            ) : ready && user ? (
              <>
                <Link href="/admissions/dashboard" className="flex h-11 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white">
                  My admissions
                </Link>
                {isConsultant && (
                  <Link href="/admissions/consultant" className="flex h-11 items-center justify-center rounded-xl border border-gray-200 text-sm font-semibold text-gray-800 dark:border-border dark:text-foreground">
                    Consultant workspace
                  </Link>
                )}
                {isStaff && (
                  <Link href="/admissions/manage" className="flex h-11 items-center justify-center rounded-xl border border-gray-200 text-sm font-semibold text-gray-800 dark:border-border dark:text-foreground">
                    Admissions console
                  </Link>
                )}
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link href={signInHref(pathname)} className="flex h-11 items-center justify-center rounded-xl border border-gray-200 text-sm font-semibold text-gray-800 dark:border-border dark:text-foreground">
                  Sign in
                </Link>
                <Link href={registerHref('/admissions/dashboard/profile')} className="flex h-11 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white">
                  Get started
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function AdmissionsFooter() {
  const launch = useLaunch();
  return (
    <footer className="mt-16 border-t print:hidden border-gray-200/80 bg-white dark:border-border dark:bg-background">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <Logo size="sm" />
            <span className="rounded-full bg-accent2-100 px-2 py-0.5 text-xs font-semibold text-brand">Admissions</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-gray-600 dark:text-muted-foreground">
            Admission requirements, past cut-off marks and honest guidance for Nigerian students. Every record shows where it came from and whether it has been checked.
          </p>
          <p className="mt-3 max-w-sm text-xs text-gray-500 dark:text-muted-foreground">
            DoLearnn is independent and is not part of JAMB or any institution. Always confirm details on the official portal before you apply or pay.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-foreground">Explore</p>
          <ul className="mt-3 space-y-2 text-sm text-gray-600 dark:text-muted-foreground">
            <li><Link className="hover:text-brand" href="/admissions/universities">Universities</Link></li>
            <li><Link className="hover:text-brand" href="/admissions/courses">Courses</Link></li>
            <li><Link className="hover:text-brand" href="/admissions/requirements">Requirements</Link></li>
            {launch.can('tools') && <li><Link className="hover:text-brand" href="/admissions/compare">Compare institutions</Link></li>}
            {launch.can('tools') && <li><Link className="hover:text-brand" href="/admissions/cut-off-marks">Cut-off marks</Link></li>}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-foreground">DoLearnn</p>
          <ul className="mt-3 space-y-2 text-sm text-gray-600 dark:text-muted-foreground">
            <li><Link className="hover:text-brand" href="/admissions/how-it-works">How it works</Link></li>
            {launch.can('account') && <li><Link className="hover:text-brand" href="/admissions/consultant">Become a consultant</Link></li>}
            {launch.can('account') && <li><Link className="hover:text-brand" href="/admissions/dashboard/support">Report wrong data</Link></li>}
            <li><Link className="hover:text-brand" href="/">JAMB practice on DoLearnn</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

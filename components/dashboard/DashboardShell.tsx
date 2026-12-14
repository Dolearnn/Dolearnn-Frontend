'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useTheme } from 'next-themes';
import {
  Bell,
  BookOpen,
  Calendar,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  CreditCard,
  Crown,
  FileSearch,
  Gift,
  GraduationCap,
  Home,
  Lightbulb,
  ListChecks,
  School,
  LogOut,
  Megaphone,
  MessageCircle,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Swords,
  Target,
  TrendingUp,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useAccountChange } from '@/hooks/use-account-change';
import { cn } from '@/lib/utils';
import { FORMS } from '@/lib/links';
import { useAnimations } from '@/lib/motion';
import { ThemeToggle } from '@/components/theme-toggle';
import { FullScreenLoader } from '@/components/ui/loader';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { dashboardPathForRole, logout } from '@/lib/api/auth';
import { getAuthUser, type AuthUser } from '@/lib/api/auth-storage';
import {
  listNotifications,
  notificationKeys,
} from '@/lib/api/notifications';
import { Logo } from '@/components/brand/Logo';
import { getMeta } from '@/lib/api/admissions';
import { claimGuestDaily } from '@/lib/api/daily';
import { claimGuestMocks } from '@/lib/api/mock-events';
import { trackPageView } from '@/lib/api/activity';
import SectionTabs, { TUTOR_TABS, tabFor } from '@/components/dashboard/SectionTabs';
import BottomNav from '@/components/dashboard/BottomNav';
import AdminBell from '@/components/admin/AdminBell';
import { useAdminAlerts } from '@/components/admin/AlertList';
import PlanPill from '@/components/billing/PlanPill';

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  // Other pages that belong to this item, so it stays highlighted on them.
  also?: string[];
  // A shorter name for the phone tab bar.
  short?: string;
  // Kept out of the phone tab bar (reached another way there).
  noTab?: boolean;
};

// One account type for learners: practice, Arena, tutoring and payments together.
const studentNav: NavItem[] = [
  { label: 'Today', href: '/student', icon: Home },
  { label: 'Practice', href: '/student/practice', icon: ListChecks },
  { label: 'Arena', href: '/student/arena', icon: Swords },
  // On phones the My week card on Today opens it.
  { label: 'My week', href: '/student/week', icon: Target, noTab: true },
  { label: 'Progress', href: '/student/progress', icon: TrendingUp },
  { label: 'Classes', href: '/student/classes', icon: GraduationCap, also: TUTOR_TABS.map((tab) => tab.href) },
  { label: 'Notifications', href: '/student/notifications', icon: Bell },
  // On phones the header's "Go Pro" button opens it.
  { label: 'Plan', href: '/student/plan', icon: Crown, noTab: true },
  // On phones the account menu opens it.
  { label: 'Invite friends', href: '/student/invite', icon: Gift, noTab: true },
  // DoLearnn Admissions is staff-only until it launches; add it back here then:
  // { label: 'Admissions', href: '/admissions/dashboard', icon: School, noTab: true },
];

const teacherNav: NavItem[] = [
  { label: 'Home', href: '/teacher', icon: Home },
  { label: 'Schedule', href: '/teacher/schedule', icon: Calendar },
  { label: 'Live classes', href: '/teacher/classes', icon: Video, short: 'Classes' },
  { label: 'Students', href: '/teacher/students', icon: Users },
  { label: 'Session Notes', href: '/teacher/notes', icon: ClipboardList, short: 'Notes' },
  { label: 'Notifications', href: '/teacher/notifications', icon: Bell },
  { label: 'Earnings', href: '/teacher/earnings', icon: Wallet },
  { label: 'Reports', href: '/teacher/reports', icon: ChartNoAxesColumnIncreasing },
  { label: 'Profile', href: '/teacher/profile', icon: Settings },
];

// `also` lists the old addresses too: alerts already saved on the server link
// to them, and next.config.js sends them on.
const adminNav: NavItem[] = [
  { label: 'Overview', href: '/admin', icon: Home },
  { label: 'Messages', href: '/admin/messages', icon: MessageCircle },
  { label: 'Students', href: '/admin/students', icon: Users, also: ['/admin/leads', '/admin/unlock'] },
  { label: 'Tutor requests', href: '/admin/intakes', icon: ClipboardList, short: 'Requests' },
  {
    label: 'Teaching',
    href: '/admin/teaching/classes',
    icon: GraduationCap,
    also: ['/admin/teaching', '/admin/classes', '/admin/teachers', '/admin/sessions'],
  },
  { label: 'Payments', href: '/admin/payments', icon: CreditCard },
  { label: 'Growth', href: '/admin/growth/events', icon: Megaphone, also: ['/admin/growth'] },
  { label: 'Content', href: '/admin/content/questions', icon: BookOpen, also: ['/admin/content', '/admin/questions', '/admin/daily'] },
  {
    label: 'Insights',
    href: '/admin/insights/impact',
    icon: ChartNoAxesColumnIncreasing,
    also: ['/admin/insights', '/admin/impact', '/admin/reports'],
  },
  { label: 'Activity log', href: '/admin/audit', icon: FileSearch },
];

type Role = 'student' | 'teacher' | 'admin';

function roleFromPath(path: string): Role {
  if (path.startsWith('/teacher')) return 'teacher';
  if (path.startsWith('/admin')) return 'admin';
  return 'student';
}

function navForRole(role: Role): NavItem[] {
  switch (role) {
    case 'teacher':
      return teacherNav;
    case 'admin':
      return adminNav;
    default:
      return studentNav;
  }
}

function roleForAuthUser(user: AuthUser | null): Role | null {
  if (!user) return null;
  if (user.role === 'ADMIN') return 'admin';
  if (user.role === 'TEACHER') return 'teacher';
  // Learners, and older parent accounts, share the learner workspace.
  return 'student';
}

/** The name of the page at `path`, e.g. "Practice" or "Teachers", for the activity log. */
function pageTitle(nav: NavItem[], path: string) {
  const tab = path.startsWith('/admin') ? tabFor(path) : undefined;
  if (tab) return tab.label;
  let best: NavItem | undefined;
  for (const item of nav) {
    const hrefs = [item.href, ...(item.also ?? [])];
    for (const href of hrefs) {
      if ((path === href || path.startsWith(`${href}/`)) && href.length >= (best?.href.length ?? 0)) {
        best = { ...item, href };
      }
    }
  }
  return best?.label;
}

function isActiveItem(item: NavItem, pathname: string, role: Role) {
  return (
    pathname === item.href ||
    (item.href !== `/${role}` && pathname.startsWith(item.href)) ||
    Boolean(item.also?.some((path) => pathname.startsWith(path)))
  );
}

const roleLabel: Record<Role, string> = {
  student: 'Learner',
  teacher: 'Teacher',
  admin: 'Admin',
};

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const animations = useAnimations();
  const pathname = usePathname();
  const router = useRouter();
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const routeRole = roleFromPath(pathname);
  const allowedRole = roleForAuthUser(authUser);
  const role = allowedRole ?? routeRole;
  // The Admissions console is not in the admin menu. Once admissions data has
  // been loaded, the account menu links to it.
  const admissionsMeta = useQuery({
    queryKey: ['adm', 'meta'],
    queryFn: getMeta,
    enabled: authChecked && allowedRole === 'admin',
    staleTime: 10 * 60_000,
  });
  const admissionsReady = (admissionsMeta.data?.counts.institutions ?? 0) > 0;
  const nav = navForRole(role);
  // What is waiting in the bell, counted on the page where it gets done.
  const alerts = useAdminAlerts(authChecked && allowedRole === 'admin');
  const waiting = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const alert of alerts.data?.actNow ?? []) {
      const path = alert.link?.split(/[?#]/)[0];
      const item = path && adminNav.find((entry) => isActiveItem(entry, path, 'admin'));
      if (item) counts[item.href] = (counts[item.href] ?? 0) + 1;
    }
    return counts;
  }, [alerts.data]);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const user = getAuthUser();
    setAuthUser(user);
    setAuthChecked(true);
  }, []);
  const accountChanged = useAccountChange(authUser);
  const queryClient = useQueryClient();

  // A score from playing the Daily before signing up moves onto the account.
  useEffect(() => {
    if (!authUser || role !== 'student') return;
    void claimGuestDaily();
    // A live event's mini-mock done as a visitor: its price and its quiz come with it.
    void claimGuestMocks().then((claimed) => {
      if (!claimed) return;
      void queryClient.invalidateQueries({ queryKey: ['billing'] });
      void queryClient.invalidateQueries({ queryKey: ['quiz'] });
    });
  }, [authUser, role, queryClient]);

  useEffect(() => {
    if (!authChecked) return;

    if (!authUser) {
      router.replace('/login');
      return;
    }

    if (authUser.mustChangePassword) {
      router.replace('/change-password');
      return;
    }

    const expectedPath = dashboardPathForRole(authUser.role);
    if (!pathname.startsWith(expectedPath)) {
      router.replace(expectedPath);
    }
  }, [authChecked, authUser, pathname, router]);

  const isWrongWorkspace = useMemo(() => {
    if (!authChecked || !allowedRole) return false;
    return routeRole !== allowedRole;
  }, [allowedRole, authChecked, routeRole]);

  // Every page a signed-in user opens shows up in the admin activity log.
  useEffect(() => {
    if (!authChecked || !authUser || isWrongWorkspace) return;
    trackPageView(pathname, pageTitle(nav, pathname));
    // nav follows the role, which is settled once auth is checked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authChecked, authUser, isWrongWorkspace, pathname]);

  const notificationsQuery = useQuery({
    queryKey: notificationKeys.all,
    queryFn: listNotifications,
    // Admins have their own bell (AdminBell).
    enabled: authChecked && !!authUser && !isWrongWorkspace && role !== 'admin',
    // Avoid a permanent 30-second polling storm as the user base grows.
    // The notifications page still invalidates this query after user actions.
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
    staleTime: 60_000,
  });

  const unreadNotificationCount = useMemo(
    () =>
      (notificationsQuery.data ?? []).filter(
        (notification) => !notification.read,
      ).length,
    [notificationsQuery.data],
  );

  const handleLogout = async () => {
    await logout();
    // A full page load also drops this account's data from memory, so the next
    // person to sign in here never sees it.
    window.location.replace('/login');
  };

  if (!authChecked || !authUser || isWrongWorkspace || accountChanged) {
    return <FullScreenLoader label="Loading your dashboard" />;
  }

  // Every role gets a bottom tab bar on phones; notifications move to the
  // header bell (on every screen size for admins). Teachers and admins have
  // more pages than fit, so the rest sit
  // behind "More", which opens the full menu.
  const tabSource = nav.filter((item) => item.label !== 'Notifications' && !item.noTab);
  const tabPicks: Record<Role, NavItem[]> = {
    student: tabSource,
    teacher: tabSource.slice(0, 4),
    // The admin pages used most day to day.
    admin: ['/admin', '/admin/messages', '/admin/students', '/admin/intakes']
      .map((href) => tabSource.find((item) => item.href === href))
      .filter((item): item is NavItem => Boolean(item)),
  };
  const hasMore = role !== 'student';
  const tabItems = tabPicks[role].map((item) => ({
    label: item.short ?? item.label,
    href: item.href,
    icon: item.icon,
    active: isActiveItem(item, pathname, role),
    waiting: waiting[item.href],
  }));
  // Work waiting on a page that is not in the tab bar shows on "More".
  const waitingInMore = nav
    .filter((item) => !tabItems.some((tab) => tab.href === item.href))
    .reduce((sum, item) => sum + (waiting[item.href] ?? 0), 0);
  const moreActive = hasMore && !tabItems.some((item) => item.active);

  return (
    <MotionConfig reducedMotion={animations.on ? 'never' : 'always'}>
    <div className="min-h-screen bg-gray-50 dark:bg-background flex">
      {/* Sidebar — desktop */}
      {/* Stays in place while the page scrolls; its own menu scrolls if it is taller than the screen. */}
      <aside className="hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto w-64 shrink-0 bg-brand text-white dark:bg-[hsl(215,40%,6%)] dark:border-r dark:border-white/5">
        <SidebarContents
          nav={nav}
          role={role}
          pathname={pathname}
          unreadNotificationCount={unreadNotificationCount}
          waiting={waiting}
        />
      </aside>

      {/* Sidebar — mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="relative w-64 bg-brand text-white dark:bg-[hsl(215,40%,6%)] flex flex-col"
            >
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute top-4 right-4 text-white/80 hover:text-white transition"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
              <SidebarContents
                onNavigate={() => setMobileOpen(false)}
                nav={nav}
                role={role}
                pathname={pathname}
                unreadNotificationCount={unreadNotificationCount}
                waiting={waiting}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-gray-200/80 dark:border-border px-4 lg:px-8 h-14 flex items-center justify-between backdrop-blur-md bg-white/85 dark:bg-card/85">
          <div className="flex items-center gap-3">
            <Link href={`/${role}`} aria-label="DoLearnn home" className="lg:hidden">
              <Logo size="sm" />
            </Link>
            <span className="hidden text-sm text-gray-500 dark:text-muted-foreground lg:inline">
              {roleLabel[role]} Dashboard
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {role === 'student' && <PlanPill />}
            {role === 'admin' ? (
              <AdminBell />
            ) : (
              <Link
                href={`/${role}/notifications`}
                aria-label={
                  unreadNotificationCount > 0
                    ? `Notifications, ${unreadNotificationCount} unread`
                    : 'Notifications'
                }
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 dark:text-white/80 dark:hover:bg-white/10 lg:hidden"
              >
                <Bell className="h-5 w-5" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-card" />
                )}
              </Link>
            )}
            {/* On phones the learner header also holds "Go Pro", so the theme
                switch moves into the account menu there. */}
            <ThemeToggle className={role === 'student' ? 'max-sm:hidden' : undefined} />
            <UserMenu user={authUser} onLogout={handleLogout} themeInMenu={role === 'student'} showAdmissions={admissionsReady} showInvite={role === 'student'} />
          </div>
        </header>
        <main
          className={cn(
            // clip, not hidden: hidden would turn main into a scroll box and break sticky bars.
            'flex-1 p-4 lg:p-8 overflow-x-clip',
            // Room for the bottom tab bar and the phone's home indicator.
            'pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8',
          )}
        >
          <SectionTabs />
          {children}
        </main>
        <BottomNav
          items={tabItems}
          onMore={hasMore ? () => setMobileOpen(true) : undefined}
          moreActive={moreActive}
          moreWaiting={waitingInMore}
        />
      </div>
    </div>
    </MotionConfig>
  );
}

function SidebarContents({
  nav,
  role,
  pathname,
  unreadNotificationCount,
  waiting,
  onNavigate,
}: {
  nav: NavItem[];
  role: Role;
  pathname: string;
  unreadNotificationCount: number;
  // Act-now items by menu item.
  waiting: Record<string, number>;
  // On phones, closes the menu after a link is tapped.
  onNavigate?: () => void;
}) {
  return (
    <>
      <div className="px-6 py-6 border-b border-white/10">
        <Link href="/" aria-label="DoLearnn home" className="inline-block" onClick={onNavigate}>
          <Logo tone="light" size="sm" />
        </Link>
        <p className="text-xs text-white/60 mt-1 capitalize">{role} workspace</p>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {nav.map((item) => {
          const active = isActiveItem(item, pathname, role);
          const hasUnreadNotifications =
            item.label === 'Notifications' && unreadNotificationCount > 0;
          const Icon = item.icon;
          return (
            <div key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  'relative flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors lg:min-h-[40px]',
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-white/80 hover:bg-white/10 hover:text-white',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    className="absolute inset-0 rounded-lg bg-white/15"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative flex min-w-0 flex-1 items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {hasUnreadNotifications && (
                    <span
                      className="h-2 w-2 rounded-full bg-red-500 ring-2 ring-white/20"
                      aria-label={`${unreadNotificationCount} unread notifications`}
                    />
                  )}
                  {waiting[item.href] > 0 && (
                    <span className="ml-auto flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-semibold tabular-nums text-white">
                      {waiting[item.href]}
                      <span className="sr-only"> to act on</span>
                    </span>
                  )}
                </span>
              </Link>
            </div>
          );
        })}
      </nav>
    </>
  );
}

function UserMenu({
  user,
  onLogout,
  themeInMenu = false,
  showAdmissions = false,
  showInvite = false,
}: {
  user: AuthUser;
  onLogout: () => void | Promise<void>;
  // Adds a light/dark switch to the menu on phones.
  themeInMenu?: boolean;
  showAdmissions?: boolean;
  showInvite?: boolean;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const animations = useAnimations();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-gray-100 dark:hover:bg-white/5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        aria-label="Open account menu"
      >
        <Avatar className="h-8 w-8">
          <AvatarImage src={undefined} alt={user.name} />
          <AvatarFallback className="bg-brand text-white text-xs font-semibold">
            {initialsOf(user.name)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden sm:block text-sm font-medium text-gray-800 dark:text-foreground max-w-[120px] truncate">
          {user.name.split(' ')[0]}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
          <span className="text-sm font-semibold text-gray-900 dark:text-foreground truncate">
            {user.name}
          </span>
          <span className="text-xs font-normal text-gray-500 dark:text-muted-foreground truncate">
            {user.email}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {themeInMenu && (
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              setTheme(isDark ? 'light' : 'dark');
            }}
            className="cursor-pointer sm:hidden"
          >
            {isDark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
            {isDark ? 'Light mode' : 'Dark mode'}
          </DropdownMenuItem>
        )}
        {themeInMenu && (
          <DropdownMenuItem
            disabled={animations.reduced}
            onSelect={(e) => {
              e.preventDefault();
              animations.setOn(!animations.switchedOn);
            }}
            className="cursor-pointer"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            {animations.reduced
              ? 'Animations are off on this phone'
              : animations.switchedOn
                ? 'Turn off animations'
                : 'Turn on animations'}
          </DropdownMenuItem>
        )}
        {showInvite && (
          <DropdownMenuItem asChild className="cursor-pointer">
            <Link href="/student/invite">
              <Gift className="mr-2 h-4 w-4" />
              Invite friends
            </Link>
          </DropdownMenuItem>
        )}
        {showAdmissions && (
          <DropdownMenuItem asChild className="cursor-pointer">
            <Link href="/admissions/manage">
              <School className="mr-2 h-4 w-4" />
              Admissions console
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild className="cursor-pointer">
          <a href={FORMS.suggestion} target="_blank" rel="noreferrer">
            <Lightbulb className="mr-2 h-4 w-4" />
            Send a suggestion
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            void onLogout();
          }}
          className="text-red-600 focus:text-red-700 focus:bg-red-50 dark:focus:bg-red-500/10 cursor-pointer"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

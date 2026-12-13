'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import AlertList, { useAdminAlerts } from '@/components/admin/AlertList';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** The bell in the admin top bar. The red number is what still has to be done, not what is unread. */
export default function AdminBell() {
  const [open, setOpen] = useState(false);
  const query = useAdminAlerts();
  const waiting = query.data?.actNow.length ?? 0;
  const close = () => setOpen(false);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void query.refetch();
      }}
    >
      <PopoverTrigger
        aria-label={waiting > 0 ? `Notifications, ${waiting} to act on` : 'Notifications'}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 dark:text-white/80 dark:hover:bg-white/10"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {waiting > 0 && (
          <span
            aria-hidden
            className="absolute right-0.5 top-0.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold tabular-nums text-white ring-2 ring-white dark:ring-card"
          >
            {waiting > 99 ? '99+' : waiting}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Notifications"
        className="flex max-h-[min(40rem,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl p-0"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <AlertList onNavigate={close} />
        </div>
        <Link
          href="/admin/notifications"
          onClick={close}
          className="flex min-h-[44px] items-center justify-center border-t border-gray-100 text-sm font-semibold text-brand hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring dark:border-border dark:text-accent2-400 dark:hover:bg-white/5"
        >
          See the daily summaries
        </Link>
      </PopoverContent>
    </Popover>
  );
}

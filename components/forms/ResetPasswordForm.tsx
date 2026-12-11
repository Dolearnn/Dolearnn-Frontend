'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { PasswordInput } from '@/components/ui/password-input';
import { useToast } from '@/hooks/use-toast';
import { dashboardPathForRole, forgotPassword, resetPassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

const schema = z
  .object({
    newPassword: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your new password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type Values = z.infer<typeof schema>;

// The link's token says who it is for and when it runs out. Reading that here
// (it is not secret, and the server still checks it) lets an expired link say
// so straight away and offer a new one, instead of failing after the learner
// has typed a new password.
function readToken(token: string): { email: string | null; expired: boolean } {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))) as { email?: unknown; exp?: unknown };
    return {
      email: typeof payload.email === 'string' ? payload.email : null,
      expired: typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now(),
    };
  } catch {
    return { email: null, expired: false };
  }
}

function maskEmail(email: string) {
  const [name, domain] = email.split('@');
  return `${name.slice(0, 2)}${'•'.repeat(Math.max(1, Math.min(6, name.length - 2)))}@${domain}`;
}

/** Shown in place of the form when the link can no longer be used. */
function ExpiredLink({ email }: { email: string | null }) {
  const resend = useMutation({ mutationFn: () => forgotPassword({ email: email! }) });

  if (resend.isSuccess && email) {
    return (
      <div className="space-y-2 text-center" role="status">
        <p className="font-semibold text-gray-950 dark:text-foreground">A new link is on its way</p>
        <p className="text-sm leading-6 text-gray-600 dark:text-muted-foreground">
          Check {maskEmail(email)} (and the spam folder). The link works for 60 minutes.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-center">
      <div>
        <p className="font-semibold text-gray-950 dark:text-foreground">This reset link no longer works</p>
        <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-muted-foreground">
          It has expired or was already used. Get a fresh one and you will be back in within a minute.
        </p>
      </div>
      {email ? (
        <Button className="h-12 w-full rounded-2xl text-[15px]" onClick={() => resend.mutate()} disabled={resend.isPending}>
          {resend.isPending ? 'Sending…' : 'Send a new link'}
        </Button>
      ) : (
        <Button asChild className="h-12 w-full rounded-2xl text-[15px]">
          <Link href="/forgot-password">Send a new link</Link>
        </Button>
      )}
      {resend.isError && (
        <p role="alert" className="text-sm text-red-600">
          We could not send it just now. Please try again.
        </p>
      )}
    </div>
  );
}

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { toast } = useToast();
  const link = useMemo(() => readToken(token), [token]);
  // Set when the server refuses the link (expired, or already used).
  const [refused, setRefused] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const mutation = useMutation({
    mutationFn: resetPassword,
    onSuccess: ({ user }) => {
      toast({
        title: 'Password reset',
        description: 'You can continue to your dashboard now.',
      });
      router.push(dashboardPathForRole(user.role));
      router.refresh();
    },
    onError: (error) => {
      if (error instanceof ApiError && (error.code === 'RESET_LINK_INVALID' || /invalid or has expired/i.test(error.message))) {
        setRefused(true);
        return;
      }
      toast({
        title: 'Could not reset password',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-red-600">
          This reset link is incomplete. Request a new one.
        </p>
        <Link href="/forgot-password" className="font-semibold text-brand hover:underline">
          Request a new reset link
        </Link>
      </div>
    );
  }

  if (link.expired || refused) return <ExpiredLink email={link.email} />;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) =>
          mutation.mutate({
            token,
            newPassword: values.newPassword,
          }),
        )}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New password</FormLabel>
              <FormControl>
                <PasswordInput className="h-12 rounded-xl" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm new password</FormLabel>
              <FormControl>
                <PasswordInput className="h-12 rounded-xl" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          disabled={mutation.isPending}
          className="h-12 w-full rounded-2xl text-[15px]"
        >
          {mutation.isPending ? 'Resetting...' : 'Reset password'}
        </Button>
      </form>
    </Form>
  );
}

'use client';

import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import AuthDivider from '@/components/forms/AuthDivider';
import GoogleAuthButton from '@/components/forms/GoogleAuthButton';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { useToast } from '@/hooks/use-toast';
import { isReturnPath } from '@/lib/return-path';
import { readProCode } from '@/lib/api/growth';
import { dashboardPathForRole, login } from '@/lib/api/auth';
import { takeStashedEmail } from '@/lib/prefill-email';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password required'),
});

type Values = z.infer<typeof schema>;

// Someone who came with a school's code goes straight to the page where it is used.
const pathAfterSignIn = (role: Parameters<typeof dashboardPathForRole>[0]) =>
  role !== 'ADMIN' && role !== 'TEACHER' && readProCode() ? '/student/plan' : dashboardPathForRole(role);

export default function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  // Arriving from "Log in instead" on the sign-up form: the email is filled in.
  useEffect(() => {
    const email = takeStashedEmail();
    if (email) form.setValue('email', email);
  }, [form]);

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: ({ user }) => {
      toast({
        title: 'Welcome back',
        description: `Signed in as ${user.name}.`,
      });
      if (user.mustChangePassword) {
        router.push('/change-password');
        router.refresh();
        return;
      }
      // Admissions and mini-mock pages send people back where they were, whatever their role.
      router.push(nextPath && (user.role === 'PARENT' || isReturnPath(nextPath)) ? nextPath : pathAfterSignIn(user.role));
      router.refresh();
    },
    onError: (error) => {
      toast({
        title: 'Login failed',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (values: Values) => {
    mutation.mutate(values);
  };

  return (
    <div className="space-y-4">
      <GoogleAuthButton mode="login" nextPath={nextPath} />
      <AuthDivider />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input className="h-12 rounded-xl" type="email" placeholder="you@example.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordInput className="h-12 rounded-xl" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-brand hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Button
            type="submit"
            disabled={mutation.isPending}
            className="h-12 w-full rounded-2xl text-[15px]"
          >
            {mutation.isPending ? 'Logging in...' : 'Log in'}
          </Button>
        </form>
      </Form>
    </div>
  );
}

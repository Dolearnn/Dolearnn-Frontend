'use client';

import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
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
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { forgotPassword } from '@/lib/api/auth';
import { takeStashedEmail } from '@/lib/prefill-email';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
});

type Values = z.infer<typeof schema>;

export default function ForgotPasswordForm() {
  const { toast } = useToast();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  // Arriving from "Reset password" on the sign-up form: the email is filled in.
  useEffect(() => {
    const email = takeStashedEmail();
    if (email) form.setValue('email', email);
  }, [form]);

  const mutation = useMutation({
    mutationFn: forgotPassword,
    onSuccess: () => {
      toast({
        title: 'Reset link sent',
        description:
          'If that email has a DoLearnn account, a reset link is on the way. It works for 60 minutes.',
      });
      form.reset();
    },
    onError: (error) => {
      toast({
        title: 'Could not send reset link',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4"
      >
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
        <Button
          type="submit"
          disabled={mutation.isPending}
          className="h-12 w-full rounded-2xl text-[15px]"
        >
          {mutation.isPending ? 'Sending...' : 'Send reset link'}
        </Button>
        <p className="text-center text-sm text-gray-600 dark:text-muted-foreground">
          Remembered it?{' '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Back to login
          </Link>
        </p>
      </form>
    </Form>
  );
}

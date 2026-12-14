'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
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
import { register } from '@/lib/api/auth';
import { rememberPlanIntent } from '@/lib/api/billing';
import { ApiError } from '@/lib/api/client';
import { rememberProCode } from '@/lib/api/growth';
import { suggestEmail } from '@/lib/email-typo';
import { stashEmail } from '@/lib/prefill-email';
import { saveGuestBaseline } from '@/lib/api/student';
import { readGuestBaseline } from '@/lib/guest-practice';

const schema = z
  .object({
    name: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email'),
    whatsapp: z
      .string()
      .refine((value) => value.length === 0 || value.length >= 7, 'Enter a valid phone number'),
    password: z.string().min(8, 'At least 8 characters'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });

type Values = z.infer<typeof schema>;

// One kind of account: the learner. After sign-up they set up their study plan.
export default function RegisterForm({ nextPath = '/student/onboarding', plan }: { nextPath?: string; plan?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      whatsapp: '',
      password: '',
      confirm: '',
    },
  });

  // The email the server said already has an account, so the form can offer
  // the two ways back in instead of a dead end.
  const [takenEmail, setTakenEmail] = useState<string | null>(null);
  const emailSuggestion = suggestEmail(form.watch('email'));

  // A plan picked on the pricing page (/register?plan=pro_monthly) is carried
  // through sign-up and onboarding to the Plan page.
  // So is a Pro code from a school's message (/register?code=...).
  useEffect(() => {
    rememberPlanIntent(plan);
    rememberProCode(new URLSearchParams(window.location.search).get('code'));
  }, [plan]);

  const mutation = useMutation({
    mutationFn: register,
    onSuccess: async ({ user }) => {
      toast({
        title: 'Account created',
        description: `Welcome to DoLearnn, ${user.name}.`,
      });
      const baseline = readGuestBaseline();
      if (baseline) await saveGuestBaseline(baseline).catch(() => null);
      router.push(nextPath);
      router.refresh();
    },
    onError: (error, input) => {
      if (error instanceof ApiError && (error.code === 'EMAIL_TAKEN' || error.status === 409)) {
        setTakenEmail(input.email);
        return;
      }
      toast({
        title: 'Registration failed',
        description:
          error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (values: Values) => {
    setTakenEmail(null);
    mutation.mutate({
      name: values.name,
      accountType: 'STUDENT',
      email: values.email,
      whatsapp: values.whatsapp || undefined,
      password: values.password,
    });
  };

  return (
    <div className="space-y-4">
      <GoogleAuthButton mode="register" nextPath={nextPath} accountType="STUDENT" />
      <AuthDivider />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full name</FormLabel>
                <FormControl>
                  <Input className="h-12 rounded-xl" placeholder="Amara Okafor" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    className="h-12 rounded-xl"
                    type="email"
                    placeholder="you@example.com"
                    {...field}
                    onChange={(event) => {
                      setTakenEmail(null);
                      field.onChange(event);
                    }}
                  />
                </FormControl>
                <FormMessage />
                {emailSuggestion && (
                  <p className="text-sm text-gray-700 dark:text-foreground/90" role="status">
                    Did you mean{' '}
                    <button
                      type="button"
                      className="font-semibold text-brand underline underline-offset-2 dark:text-accent2-400"
                      onClick={() => form.setValue('email', emailSuggestion, { shouldValidate: true })}
                    >
                      {emailSuggestion}
                    </button>
                    ?
                  </p>
                )}
                {takenEmail && (
                  <div role="alert" className="rounded-2xl bg-amber-50 p-4 dark:bg-amber-500/10">
                    <p className="text-sm font-semibold text-gray-950 dark:text-foreground">You already have an account</p>
                    <p className="mt-1 break-words text-sm text-gray-700 dark:text-muted-foreground">
                      {takenEmail} is already registered. Log in, or reset your password if you have forgotten it.
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <Button
                        type="button"
                        className="h-11 rounded-xl"
                        onClick={() => {
                          stashEmail(takenEmail);
                          router.push('/login');
                        }}
                      >
                        Log in instead
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 rounded-xl"
                        onClick={() => {
                          stashEmail(takenEmail);
                          router.push('/forgot-password');
                        }}
                      >
                        Reset password
                      </Button>
                    </div>
                  </div>
                )}
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="whatsapp"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  WhatsApp number <span className="font-normal text-gray-500">(optional, so we can help if you get stuck)</span>
                </FormLabel>
                <FormControl>
                  <Input className="h-12 rounded-xl" type="tel" placeholder="+234 800 000 0000" {...field} />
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
          <FormField
            control={form.control}
            name="confirm"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm password</FormLabel>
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
            {mutation.isPending ? 'Creating account...' : 'Create account'}
          </Button>
        </form>
      </Form>
    </div>
  );
}

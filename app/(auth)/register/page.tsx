import Link from 'next/link';
import InviteNote from '@/components/invite/InviteNote';
import RegisterForm from '@/components/forms/RegisterForm';
import { isMockPath, safeReturnPath } from '@/lib/return-path';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; next?: string; plan?: string }>;
}) {
  const { from, next, plan } = await searchParams;
  const fromPractice = from === 'practice';
  const returnPath = safeReturnPath(next);

  return (
    <div className="rounded-3xl border border-gray-200/80 bg-white p-6 shadow-sm dark:border-border dark:bg-card sm:p-8">
      <h1 className="mb-1 font-display text-[26px] font-bold tracking-tight text-gray-950 dark:text-foreground">
        {fromPractice ? 'Keep practising' : returnPath ? 'Create your free account' : 'Create your account'}
      </h1>
      <p className="mb-6 text-sm text-gray-600 dark:text-muted-foreground">
        {fromPractice
          ? 'Create a free learner account to use the full question bank and track progress over time.'
          : isMockPath(returnPath)
            ? 'It saves your mini-mock result, explains every answer and gives you free practice every day.'
            : returnPath
            ? 'One DoLearnn account for admissions checks, recommendations, practice and more.'
            : 'One account for practice, the Arena, tutoring and progress.'}
      </p>
      <InviteNote />
      <RegisterForm plan={plan} {...(returnPath ? { nextPath: returnPath } : {})} />
      <p className="mt-6 text-sm text-gray-600 dark:text-muted-foreground">
        Have an account?{' '}
        <Link
          href={fromPractice ? '/login?next=practice' : returnPath ? `/login?next=${encodeURIComponent(returnPath)}` : '/login'}
          className="font-semibold text-brand hover:underline dark:text-accent2-400"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import MiniMock from '@/components/mock/MiniMock';

export const metadata: Metadata = {
  title: 'Free JAMB mini-mock | DoLearnn',
  description: '30 JAMB questions in 20 minutes, free. See your score and your weak topics as soon as you finish.',
};

export default async function MiniMockPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <main className="min-h-screen bg-gray-50">
      <header className="flex h-14 items-center px-4 sm:px-6">
        <Link href="/" aria-label="DoLearnn home">
          <Logo size="sm" />
        </Link>
      </header>
      <div className="mx-auto max-w-xl px-4 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-2">
        <MiniMock code={code.toUpperCase()} />
      </div>
    </main>
  );
}

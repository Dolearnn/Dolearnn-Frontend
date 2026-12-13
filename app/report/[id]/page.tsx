import type { Metadata } from 'next';
import { Logo } from '@/components/brand/Logo';
import ParentReport from '@/components/report/ParentReport';

// What WhatsApp shows under the link: nothing about the student.
export const metadata: Metadata = {
  title: 'Weekly progress report | DoLearnn',
  description: 'Days practised, score and what comes next.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
  openGraph: { title: 'Weekly progress report', description: 'Days practised, score and what comes next.', images: ['/logo.png'] },
};

export default async function ParentReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="min-h-screen bg-[#f4f8fb] px-4 pb-12 pt-6 dark:bg-background">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo size="md" className="dark:hidden" />
          <Logo size="md" tone="light" className="hidden dark:inline-flex" />
        </div>
        <ParentReport id={id} />
      </div>
    </main>
  );
}

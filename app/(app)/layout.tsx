import DashboardShell from '@/components/dashboard/DashboardShell';
import WhyProHost from '@/components/billing/WhyPro';
import SendKeptAnswers from '@/components/quiz/SendKeptAnswers';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell>
      <SendKeptAnswers />
      {children}
      <WhyProHost />
    </DashboardShell>
  );
}

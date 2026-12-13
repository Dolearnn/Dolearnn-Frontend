import DashboardShell from '@/components/dashboard/DashboardShell';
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
    </DashboardShell>
  );
}

'use client';

import { Suspense, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import AutoList from '@/components/admin/messages/AutoList';
import ParentsTab from '@/components/admin/messages/ParentsTab';
import SendForm from '@/components/admin/messages/SendForm';
import SentList from '@/components/admin/messages/SentList';
import { Segments } from '@/components/admin/messages/parts';
import PageHeader from '@/components/dashboard/PageHeader';

export default function AdminMessagesPage() {
  return (
    <Suspense fallback={null}>
      <Messages />
    </Suspense>
  );
}

type Tab = 'send' | 'auto' | 'parents';

function Messages() {
  const params = useSearchParams();
  const asked = params.get('tab');
  const [tab, setTab] = useState<Tab>(asked === 'auto' || asked === 'parents' ? asked : 'send');
  const sent = useRef<HTMLDivElement>(null);

  return (
    <div className="max-w-6xl">
      <PageHeader title="Messages" description="Write to one student or a group, and see who opened it and did something about it." />
      <div className="mb-6 sm:max-w-sm">
        <Segments label="Messages" options={[['send', 'Send'], ['auto', 'Automatic'], ['parents', 'Parents']] as const} value={tab} onChange={setTab} />
      </div>
      {tab === 'auto' ? (
        <AutoList />
      ) : tab === 'parents' ? (
        <ParentsTab />
      ) : (
        <div className="space-y-6">
          <SendForm startWith={params.get('to')} onSent={() => sent.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
          <div ref={sent} className="scroll-mt-20">
            <SentList />
          </div>
        </div>
      )}
    </div>
  );
}

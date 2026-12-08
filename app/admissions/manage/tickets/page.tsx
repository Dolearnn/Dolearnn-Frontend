'use client';

import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Inbox } from 'lucide-react';
import { manage, type Loose } from '@/lib/api/admissions';
import { Pager, Toggle, opsApi, statusTone, useAdmAction } from '@/components/admissions/ops-kit';
import { Button, Detail, EmptyState, ErrorState, Field, LoadingCards, PageTitle, Select, Sheet, StatusPill, Textarea, cardClass } from '@/components/admissions/ui';
import { errorMessage, formatDateTime, label, ticketKindLabel, ticketStatusLabel } from '@/lib/admissions';
import { cn } from '@/lib/utils';

export default function ManageTicketsPage() {
  const [status, setStatus] = useState('OPEN');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['adm', 'manage', 'tickets', status, kind, page],
    queryFn: () => opsApi.tickets(status, kind, page),
    placeholderData: keepPreviousData,
  });
  const open = query.data?.items.find((item) => item.id === openId) ?? null;

  return (
    <div>
      <PageTitle title="Tickets" description="Help requests, reports of wrong data and booking disputes from learners." />
      <div className="mb-5 grid grid-cols-2 gap-2 sm:w-[420px]">
        <Select
          aria-label="Status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {Object.entries(ticketStatusLabel).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Kind"
          value={kind}
          onChange={(event) => {
            setKind(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All kinds</option>
          {Object.entries(ticketKindLabel).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingCards count={3} />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState icon={Inbox} title="Nothing to handle">
          {status || kind ? 'No tickets match these filters.' : 'No learner has sent a request yet.'}
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-3">
            {query.data.items.map((ticket) => (
              <li key={ticket.id}>
                <button type="button" onClick={() => setOpenId(ticket.id)} className={cn(cardClass, 'block w-full p-4 text-left transition hover:border-brand/40')}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="min-w-0 font-semibold text-gray-950 dark:text-foreground">{ticket.subject}</span>
                    <StatusPill tone={statusTone(ticket.status)}>{label(ticketStatusLabel, ticket.status)}</StatusPill>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {label(ticketKindLabel, ticket.kind)} · {ticket.user?.name} · {formatDateTime(ticket.createdAt)}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-gray-700 dark:text-foreground">{ticket.body}</p>
                </button>
              </li>
            ))}
          </ul>
          <Pager page={page} total={query.data.total} pageSize={30} onChange={setPage} />
        </>
      )}
      {open && <TicketSheet ticket={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function TicketSheet({ ticket, onClose }: { ticket: Loose; onClose: () => void }) {
  const [status, setStatus] = useState<string>(ticket.status === 'OPEN' ? 'IN_PROGRESS' : ticket.status);
  const [resolution, setResolution] = useState<string>(ticket.resolution ?? '');
  const [assignToMe, setAssignToMe] = useState(!ticket.assignedToId);
  const closing = status === 'RESOLVED' || status === 'CLOSED';
  const save = useAdmAction(
    () => manage.updateTicket(ticket.id, { status, resolution: resolution.trim() || null, assignToMe }),
    resolution.trim() && resolution.trim() !== (ticket.resolution ?? '') ? 'Saved. The learner has been sent your reply.' : 'Ticket updated',
    onClose,
  );

  return (
    <Sheet open onClose={onClose} title={ticket.subject}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(undefined);
        }}
      >
        <dl>
          <Detail term="From">
            {ticket.user?.name}
            <span className="block text-xs font-normal text-gray-500">{ticket.user?.email}</span>
          </Detail>
          <Detail term="Kind">{label(ticketKindLabel, ticket.kind)}</Detail>
          <Detail term="Sent">{formatDateTime(ticket.createdAt)}</Detail>
          {ticket.entityType && (
            <Detail term="About">
              {ticket.entityType.toLowerCase()} <span className="break-all text-xs font-normal text-gray-500">{ticket.entityId}</span>
            </Detail>
          )}
          <Detail term="Assigned">{ticket.assignedToId ? 'Yes' : 'Nobody yet'}</Detail>
        </dl>
        <p className="whitespace-pre-line rounded-2xl bg-gray-50 p-3 text-sm text-gray-800 dark:bg-muted/40 dark:text-foreground">{ticket.body}</p>

        <Field label="Status" htmlFor="ticket-status">
          <Select id="ticket-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            {Object.entries(ticketStatusLabel).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Reply to the learner"
          htmlFor="ticket-reply"
          hint={closing ? 'Required before you resolve or close. Sent to the learner as a notification.' : 'Optional for now. Saving a new reply notifies the learner.'}
        >
          <Textarea id="ticket-reply" value={resolution} maxLength={4000} onChange={(event) => setResolution(event.target.value)} />
        </Field>
        {!ticket.assignedToId && <Toggle checked={assignToMe} onChange={setAssignToMe} label="Assign to me" />}
        <Button type="submit" block loading={save.isPending} disabled={closing && !resolution.trim()}>
          Save
        </Button>
      </form>
    </Sheet>
  );
}

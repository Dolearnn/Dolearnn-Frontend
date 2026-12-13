'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { sheetContent } from '@/components/quiz/pills';
import { cn } from '@/lib/utils';
import { lagosTime } from './parts';
import { people } from './use-settled';

/** "Send to 23 people?" A large group also has to have its number typed. */
export default function ConfirmSend({
  count,
  needsNumber,
  sendAt,
  title,
  pending,
  onClose,
  onConfirm,
}: {
  count: number;
  needsNumber: boolean;
  sendAt: string | null;
  title: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState('');
  const ready = !needsNumber || typed.replace(/\D/g, '') === String(count);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[90dvh] max-w-md', sheetContent)}>
        <DialogHeader>
          <DialogTitle>
            {sendAt ? 'Schedule for' : 'Send to'} {people(count)}?
          </DialogTitle>
          <DialogDescription>
            “{title}” {sendAt ? `goes out ${lagosTime(sendAt)}. You can cancel it before then.` : 'goes out now and cannot be taken back.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready && !pending) onConfirm();
          }}
        >
          {needsNumber && (
            <div className="space-y-1.5">
              <Label htmlFor="confirm-count">This is a large group. Type {count} to confirm.</Label>
              <Input id="confirm-count" inputMode="numeric" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} className="h-11" />
            </div>
          )}
          <Button type="submit" disabled={!ready || pending} className="h-12 w-full rounded-2xl">
            {pending ? 'One moment…' : sendAt ? 'Schedule it' : `Send to ${people(count)}`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

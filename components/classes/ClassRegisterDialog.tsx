'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { sheetContent } from '@/components/quiz/pills';
import { useToast } from '@/hooks/use-toast';
import { DEPARTMENT_NAMES } from '@/lib/api/billing';
import {
  classKeys,
  classTime,
  getAdminRegister,
  getTeacherRegister,
  saveAdminRecording,
  saveTeacherRecording,
  type AdminClass,
} from '@/lib/api/classes';
import { cn } from '@/lib/utils';

export function adminClassLabel(row: Pick<AdminClass, 'kind' | 'department' | 'subjectName'>) {
  return row.kind === 'DEPARTMENT' && row.department ? `${row.subjectName} · ${DEPARTMENT_NAMES[row.department]}` : row.subjectName;
}

/**
 * One class's register (who joined, which placed learners missed it) and the
 * recording and notes form. Saving the recording tells those who missed it.
 */
export default function ClassRegisterDialog({
  liveClass,
  as,
  onClose,
}: {
  liveClass: AdminClass;
  as: 'teacher' | 'admin';
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const register = useQuery({
    queryKey: classKeys.register(liveClass.id),
    queryFn: () => (as === 'teacher' ? getTeacherRegister(liveClass.id) : getAdminRegister(liveClass.id)),
  });
  const [recordingUrl, setRecordingUrl] = useState(liveClass.recordingUrl ?? '');
  const [notesUrl, setNotesUrl] = useState(liveClass.notesUrl ?? '');
  const [notes, setNotes] = useState(liveClass.notes ?? '');
  const started = new Date(liveClass.startsAt) <= new Date();

  const save = useMutation({
    mutationFn: () => {
      const input = { recordingUrl: recordingUrl.trim() || null, notesUrl: notesUrl.trim() || null, notes: notes.trim() || null };
      return as === 'teacher' ? saveTeacherRecording(liveClass.id, input) : saveAdminRecording(liveClass.id, input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      toast({ title: 'Saved', description: 'Learners who missed the class have been told where to catch up.' });
      onClose();
    },
    onError: (error) => toast({ title: 'Could not save', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' }),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[90dvh] max-w-lg overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>{adminClassLabel(liveClass)}</DialogTitle>
          <DialogDescription>
            {classTime(liveClass.startsAt)}
            {liveClass.topic ? ` · ${liveClass.topic}` : ''}
            {liveClass.teacherName ? ` · ${liveClass.teacherName}` : ''}
          </DialogDescription>
        </DialogHeader>

        <section aria-label="Register" className="space-y-3">
          {register.isLoading ? (
            <Skeleton className="h-20 w-full rounded-2xl" />
          ) : register.isError || !register.data ? (
            <p className="text-sm text-red-600">{register.error instanceof Error ? register.error.message : 'The register could not load.'}</p>
          ) : (
            <>
              <NameList title={`Joined (${register.data.joined.length})`} names={register.data.joined.map((row) => row.name)} empty="Nobody has joined yet." />
              {started && (
                <NameList
                  title={`Placed in this class but did not join (${register.data.missed.length})`}
                  names={register.data.missed.map((row) => row.name)}
                  empty="Everyone placed in this class joined."
                />
              )}
            </>
          )}
        </section>

        <form
          className="space-y-4 border-t border-gray-100 pt-4 dark:border-white/10"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <p className="text-sm text-gray-600 dark:text-muted-foreground">
            After the class, paste the Google Meet recording link (it saves to the organiser&apos;s Google Drive; share it as &quot;Anyone with the link&quot;) and the notes.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="recording-url">Recording link</Label>
            <Input id="recording-url" type="url" inputMode="url" placeholder="https://drive.google.com/…" value={recordingUrl} onChange={(event) => setRecordingUrl(event.target.value)} className="h-12 rounded-2xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes-url">Notes link (optional)</Label>
            <Input id="notes-url" type="url" inputMode="url" placeholder="https://docs.google.com/…" value={notesUrl} onChange={(event) => setNotesUrl(event.target.value)} className="h-12 rounded-2xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="class-notes">Notes for learners (optional)</Label>
            <Textarea id="class-notes" rows={4} maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} className="rounded-2xl" />
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="h-12 flex-1 rounded-2xl">
              Close
            </Button>
            <Button type="submit" disabled={save.isPending} className="h-12 flex-1 rounded-2xl">
              {save.isPending ? 'Saving…' : 'Save recording and notes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NameList({ title, names, empty }: { title: string; names: string[]; empty: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground">{title}</h3>
      {names.length === 0 ? (
        <p className="mt-1 text-sm text-gray-500 dark:text-muted-foreground">{empty}</p>
      ) : (
        <p className="mt-1 text-sm leading-6 text-gray-700 dark:text-foreground/85">{names.join(', ')}</p>
      )}
    </div>
  );
}

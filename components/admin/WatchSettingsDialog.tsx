'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { sheetContent, stickyFooter } from '@/components/quiz/pills';
import { saveWatchSettings, watchKeys, type WatchSettings } from '@/lib/api/watch';
import { cn } from '@/lib/utils';

// The limits match the backend (src/features/watch/watch.routes.ts).
const FIELDS: Array<{ key: keyof WatchSettings; label: string; unit: string; min: number; max: number }> = [
  { key: 'inactiveDays', label: 'No practice for', unit: 'days', min: 2, max: 30 },
  { key: 'failedSignIns', label: 'Wrong passwords in a row', unit: 'times', min: 2, max: 20 },
  { key: 'missedClasses', label: 'Live classes missed in a row', unit: 'classes', min: 1, max: 10 },
  { key: 'scoreDropPoints', label: 'Subject score down in 2 weeks by', unit: 'points', min: 5, max: 50 },
  { key: 'stuckWeeks', label: 'Same topic weak for', unit: 'weeks', min: 1, max: 8 },
  { key: 'proEndingDays', label: 'Pro ends within', unit: 'days', min: 1, max: 30 },
  { key: 'freeLimitDays', label: 'Reached the free limit in a week on', unit: 'days', min: 1, max: 7 },
];

/** When a student is listed in Students to watch. */
export default function WatchSettingsDialog({ settings, onClose }: { settings: WatchSettings; onClose: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Record<keyof WatchSettings, string>>(
    () => Object.fromEntries(FIELDS.map(({ key }) => [key, String(settings[key])])) as Record<keyof WatchSettings, string>,
  );
  const isValid = ({ key, min, max }: (typeof FIELDS)[number]) =>
    /^\d+$/.test(values[key]) && Number(values[key]) >= min && Number(values[key]) <= max;

  const save = useMutation({
    mutationFn: () =>
      saveWatchSettings(Object.fromEntries(FIELDS.map(({ key }) => [key, Number(values[key])])) as unknown as WatchSettings),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: watchKeys.list });
      toast({ title: 'Saved', description: 'The list has been worked out again.' });
      onClose();
    },
    onError: (error) =>
      toast({
        title: 'Could not save',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      }),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn('max-h-[85vh] max-w-md overflow-y-auto', sheetContent)}>
        <DialogHeader>
          <DialogTitle>When to list a student</DialogTitle>
          <DialogDescription>A student is listed as soon as one of these is true.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <ul className="divide-y divide-gray-100 dark:divide-border">
            {FIELDS.map((field) => (
              <li key={field.key} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <Label htmlFor={`watch-${field.key}`} className="text-sm font-medium leading-5">
                    {field.label}
                  </Label>
                  {!isValid(field) && (
                    <p id={`watch-${field.key}-error`} className="text-xs text-red-700 dark:text-red-300">
                      Choose {field.min} to {field.max}
                    </p>
                  )}
                </div>
                <Input
                  id={`watch-${field.key}`}
                  inputMode="numeric"
                  value={values[field.key]}
                  onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value.trim() }))}
                  aria-invalid={!isValid(field)}
                  aria-describedby={isValid(field) ? undefined : `watch-${field.key}-error`}
                  className="h-11 w-16 shrink-0 text-center tabular-nums"
                />
                <span className="w-14 shrink-0 text-sm text-gray-500 dark:text-muted-foreground">{field.unit}</span>
              </li>
            ))}
          </ul>
          <div className={stickyFooter}>
            <Button type="submit" disabled={save.isPending || !FIELDS.every(isValid)} className="h-12 w-full rounded-2xl">
              {save.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { findStudents, messageKeys, type StudentHit } from '@/lib/api/messages';
import { useSettled } from './use-settled';

/** Find one student by name or email. */
export default function StudentPicker({ student, onChange }: { student: StudentHit | null; onChange: (next: StudentHit | null) => void }) {
  const [text, setText] = useState('');
  const query = useSettled(text.trim(), 300);
  const hits = useQuery({ queryKey: messageKeys.students(query), queryFn: () => findStudents(query), enabled: query.length >= 2 });

  if (student) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-gray-100 px-4 py-2 dark:bg-white/5">
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-semibold text-gray-950 dark:text-foreground">{student.name}</p>
          <p className="truncate text-gray-600 dark:text-muted-foreground">{student.email}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={`Choose someone other than ${student.name}`}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    );
  }
  return (
    <div className="mt-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Name or email"
          aria-label="Find a student by name or email"
          className="h-11 pl-10"
        />
      </div>
      {query.length >= 2 && hits.isError && <p className="mt-2 text-sm text-red-700 dark:text-red-300">The search did not work. Try again.</p>}
      {query.length >= 2 && hits.data && (
        <ul className="mt-2 max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-2xl border border-gray-200 dark:divide-border dark:border-border">
          {hits.data.length === 0 && <li className="px-4 py-3 text-sm text-gray-500 dark:text-muted-foreground">No student found.</li>}
          {hits.data.map((hit) => (
            <li key={hit.id}>
              <button
                type="button"
                onClick={() => onChange(hit)}
                className="block min-h-[48px] w-full px-4 py-2 text-left text-sm hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none dark:hover:bg-white/5 dark:focus-visible:bg-white/5"
              >
                <span className="block truncate font-medium text-gray-950 dark:text-foreground">{hit.name}</span>
                <span className="block truncate text-gray-500 dark:text-muted-foreground">{hit.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

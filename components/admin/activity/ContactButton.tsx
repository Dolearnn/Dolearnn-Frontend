'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

/** WhatsApp with a ready-written message when the student gave a number, otherwise the Messages page. */
export default function ContactButton({
  person,
  message,
  label = 'Message',
}: {
  person: { id: string; name: string; whatsapp: string | null };
  /** What follows "Hi Ada, this is DoLearnn." */
  message: string;
  label?: string;
}) {
  const text = `Hi ${person.name.split(' ')[0]}, this is DoLearnn. ${message}`;
  return (
    <Button asChild className="h-11 rounded-2xl px-4 max-sm:w-full">
      {person.whatsapp ? (
        <a
          href={`https://wa.me/${person.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {label}
          <span className="sr-only">: {person.name}, on WhatsApp</span>
        </a>
      ) : (
        <Link href={`/admin/messages?to=${person.id}`}>
          {label}
          <span className="sr-only">: {person.name}</span>
        </Link>
      )}
    </Button>
  );
}

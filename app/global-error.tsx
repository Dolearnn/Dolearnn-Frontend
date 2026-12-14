'use client';

import './globals.css';
import PageError from './error';

/** The same page for the rare error that takes the whole layout with it. */
export default function GlobalError({ error }: { error: Error }) {
  return (
    <html lang="en">
      <body>
        <PageError error={error} />
      </body>
    </html>
  );
}

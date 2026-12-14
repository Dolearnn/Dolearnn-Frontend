const path = require('path');

const apiOrigin = (() => {
  try {
    return new URL(
      process.env.NEXT_PUBLIC_API_URL ||
        (process.env.NODE_ENV === 'development'
          ? 'http://localhost:4000/api'
          : 'https://dolearnn-backend-oi4r.onrender.com/api'),
    ).origin;
  } catch {
    return process.env.NODE_ENV === 'development'
      ? 'http://localhost:4000'
      : 'https://dolearnn-backend-oi4r.onrender.com';
  }
})();

const csp = [
  "default-src 'self'",   
  "base-uri 'self'",  
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
  `script-src 'self' 'unsafe-inline' ${process.env.NODE_ENV === 'development' ? "'unsafe-eval'" : ''} https://accounts.google.com/gsi/client`,
  `connect-src 'self' ${apiOrigin} https://accounts.google.com https://oauth2.googleapis.com`,
  "frame-src 'self' https://accounts.google.com",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  outputFileTracingRoot: path.join(__dirname),
  // The parent workspace (/family) merged into the single learner account.
  // Old links (bookmarks, emails, shared Arena codes) land on the same page there.
  async redirects() {
    return [
      // The public warm-up became the Daily; shared links keep working.
      { source: '/practice', destination: '/daily', permanent: true },
      { source: '/family/quiz/:path*', destination: '/student/practice/:path*', permanent: true },
      { source: '/family/quiz', destination: '/student/practice', permanent: true },
      { source: '/family/children/:path*', destination: '/student/tutor', permanent: true },
      { source: '/family/children', destination: '/student/tutor', permanent: true },
      { source: '/family/learning', destination: '/student', permanent: true },
      { source: '/family/:path*', destination: '/student/:path*', permanent: true },
      { source: '/family', destination: '/student', permanent: true },
      // The links learners share (lib/share-card.ts): sign-up or the Daily, with what was shared as the source.
      ...[
        ['i', 'improvement_card', 'register'],
        ['s', 'streak_card', 'register'],
        ['join', 'invite', 'register'],
        ['a', 'arena_invite', 'register'],
        ['d', 'daily_result', 'daily'],
      ].map(([path, shared, page]) => ({
        source: `/${path}/:code([A-Za-z0-9]{4,12})`,
        destination: `/${page}?utm_source=${shared}&utm_medium=student_share&ref=:code`,
        permanent: false,
      })),
      // A shared mini-mock result opens the same event (lib/share-card.ts, mockLink).
      {
        source: '/e/:event([A-Za-z0-9]{3,12})/:code([A-Za-z0-9]{4,12})',
        destination: '/mock/:event?utm_source=mock_result&utm_medium=student_share&utm_campaign=:event&ref=:code',
        permanent: false,
      },
      {
        source: '/e/:event([A-Za-z0-9]{3,12})',
        destination: '/mock/:event?utm_source=mock_result&utm_medium=student_share&utm_campaign=:event',
        permanent: false,
      },
      { source: '/admin/growth', destination: '/admin/growth/events', permanent: false },
      // The admin menu went from 13 items to 9. Saved alerts, emails and bookmarks use the old addresses.
      // Leads are part of the Students list. Browsers may have kept the first of these two.
      { source: '/admin/students/leads', destination: '/admin/students?plan=LEAD', permanent: false },
      { source: '/admin/leads', destination: '/admin/students?plan=LEAD', permanent: false },
      { source: '/admin/classes', destination: '/admin/teaching/classes', permanent: true },
      { source: '/admin/teachers', destination: '/admin/teaching/teachers', permanent: true },
      { source: '/admin/sessions', destination: '/admin/teaching/sessions', permanent: true },
      { source: '/admin/questions', destination: '/admin/content/questions', permanent: true },
      { source: '/admin/daily', destination: '/admin/content/daily', permanent: true },
      { source: '/admin/impact', destination: '/admin/insights/impact', permanent: true },
      { source: '/admin/reports', destination: '/admin/insights/reports', permanent: true },
      { source: '/admin/teaching', destination: '/admin/teaching/classes', permanent: false },
      { source: '/admin/content', destination: '/admin/content/questions', permanent: false },
      { source: '/admin/insights', destination: '/admin/insights/impact', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;

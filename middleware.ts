import { NextResponse, type NextRequest } from 'next/server';

/*
 * admissions.dolearnn.com serves the pages under /admissions, so
 * admissions.dolearnn.com/universities shows /admissions/universities.
 * Sign-in pages and paths that already start with /admissions are shared and
 * left alone. Any other host is untouched.
 */

// Sign-in pages, and the main app's areas a sign-in can land on, stay reachable on the admissions host.
const SHARED = ['/login', '/register', '/forgot-password', '/reset-password', '/change-password', '/unsubscribe', '/report', '/admissions', '/student', '/admin', '/teacher', '/daily', '/status'];

export function middleware(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').toLowerCase();
  if (!host.startsWith('admissions.')) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (SHARED.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = pathname === '/' ? '/admissions' : `/admissions${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Skip Next.js internals and files with an extension (images, icons, the manifest, the service worker).
  matcher: ['/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)'],
};

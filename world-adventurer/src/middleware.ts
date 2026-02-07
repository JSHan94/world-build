import { auth } from '@/world-app/auth/config';
import { NextResponse } from 'next/server';

const publicPaths = ['/login', '/api/auth', '/api/verify'];

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Dev mode: skip all auth checks
  if (process.env.NODE_ENV === 'development') {
    return NextResponse.next();
  }

  const isPublic = publicPaths.some((p) => pathname.startsWith(p));
  if (isPublic) return NextResponse.next();

  if (!req.auth) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};

import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/account', '/admin'];
const AUTH_PAGES = ['/login', '/register'];
const DEV_PREFIX = '/admin/dev';
const ACCESS_COOKIE = 'forme_access_token';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // F49: Block all /admin/dev/* routes in production builds with an explicit HTTP 404.
  if (
    process.env.NODE_ENV === 'production' &&
    (pathname === DEV_PREFIX || pathname.startsWith(`${DEV_PREFIX}/`))
  ) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const hasAccessToken = Boolean(request.cookies.get(ACCESS_COOKIE)?.value);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isProtected && !hasAccessToken) {
    const loginUrl = new URL('/login', request.url);
    if (pathname.startsWith('/') && !pathname.startsWith('//')) {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (AUTH_PAGES.includes(pathname) && hasAccessToken) {
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/account/:path*', '/admin/:path*', '/login', '/register'],
};

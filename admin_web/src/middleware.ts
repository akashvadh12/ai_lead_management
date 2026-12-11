import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE_NAME = '__session';

// /embed/auth signs the embedded editor in (Flutter WebView) before a session cookie exists.
// /share/<token> is the read-only client view of a shared PDF.
const PUBLIC_PATHS = ['/login', '/embed/auth', '/share'];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  if (pathname.startsWith('/api/')) return true;
  if (pathname.startsWith('/_next/')) return true;
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return true;
  return false;
}

/** `/documents/<id>?embed=1` is served by the chrome-less embedded editor (same URL). */
function embedRewrite(req: NextRequest): URL | null {
  const { pathname, searchParams } = req.nextUrl;
  const embed = searchParams.get('embed');
  if (embed !== '1' && embed !== 'true') return null;
  const m = /^\/documents\/([^/]+)\/?$/.exec(pathname);
  if (!m) return null;
  const url = req.nextUrl.clone();
  url.pathname = `/embed/documents/${m[1]}`;
  return url;
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = '/login';
    const next = `${pathname}${search}`;
    if (next && next !== '/') {
      loginUrl.searchParams.set('next', next);
    } else {
      loginUrl.search = '';
    }
    return NextResponse.redirect(loginUrl);
  }

  const rewrite = embedRewrite(req);
  if (rewrite) return NextResponse.rewrite(rewrite);

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

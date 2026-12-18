export const PUBLIC_PATHS = [
  '/login',
  '/embed/auth',
  '/share',
  '/privacy-policy',
  '/terms-and-conditions',
  '/privacy',
  '/terms',
] as const;

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  if (pathname.startsWith('/api/')) return true;
  if (pathname.startsWith('/_next/')) return true;
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return true;
  return false;
}

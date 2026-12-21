const PROTECTED_PREFIXES = [
  "/dashboard",
  "/projects",
  "/curriculum",
  "/modules",
  "/learning-designer",
  "/assessment-lab",
  "/module-auditor",
  "/settings",
] as const;
const AUTH_ONLY_PATHS = ["/login", "/register", "/forgot-password"] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isAuthOnlyPath(pathname: string): boolean {
  return AUTH_ONLY_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

export function resolveRouteRedirect(params: {
  pathname: string;
  isAuthenticated: boolean;
}): string | null {
  const { pathname, isAuthenticated } = params;

  if (!isAuthenticated && isProtectedPath(pathname)) {
    const search = new URLSearchParams({ redirectTo: pathname });
    return `/login?${search.toString()}`;
  }

  if (isAuthenticated && isAuthOnlyPath(pathname)) {
    return "/dashboard";
  }

  return null;
}

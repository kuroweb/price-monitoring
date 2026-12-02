export const matchesPath = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`)

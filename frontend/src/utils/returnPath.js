export function loginPath(location) {
  const from = location.pathname + location.search + location.hash;
  return '/login?' + new URLSearchParams({ from });
}

export function returnPath(from, role) {
  const fallback = `/${role}/dashboard`;
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) return fallback;
  const url = new URL(from, 'https://school.invalid');
  const area = url.pathname.split('/')[1];
  const allowed = area === role || (area === 'teacher' && role === 'admin') || url.pathname === '/profile';
  return allowed && url.origin === 'https://school.invalid' ? url.pathname + url.search + url.hash : fallback;
}

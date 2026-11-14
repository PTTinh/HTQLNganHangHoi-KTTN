const AVATAR_PALETTE = [
  '#2269eb',
  '#0ea5e9',
  '#10b981',
  '#7c3aed',
  '#d97706',
  '#e11d48',
  '#0d9488',
];

export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
  }
  return parts[0]?.[0]?.toUpperCase() || 'U';
}

export function getAvatarColor(seed) {
  const str = String(seed || 'u');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

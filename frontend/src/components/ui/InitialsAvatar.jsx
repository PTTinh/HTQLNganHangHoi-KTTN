import { getAvatarColor, getInitials } from '../../utils/ui';

export default function InitialsAvatar({ name, seed = name }) {
  return <span className="user-avatar-chip" aria-hidden="true" style={{ background: getAvatarColor(seed) }}>{getInitials(name)}</span>;
}

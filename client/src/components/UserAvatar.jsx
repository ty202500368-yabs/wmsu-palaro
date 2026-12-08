import { useEffect, useState } from 'react';

function getInitials(fullName) {
  if (!fullName) return 'WP';
  return fullName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/**
 * Renders a user's avatar image with automatic fallback to name initials.
 */
export default function UserAvatar({ fullName, avatarUrl, sizeClass = 'w-8 h-8 text-xs' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const initials = getInitials(fullName);

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={fullName ? `${fullName} avatar` : 'User avatar'}
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover border border-stone-200 shrink-0 bg-stone-100`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full bg-crimson-800 text-white font-bold flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

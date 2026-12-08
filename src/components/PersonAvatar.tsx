import React, { useEffect, useState } from 'react';
import { CreditRole } from '../types/music';
import { getCachedPortrait, prefetchPersonPortraits } from '../utils/personPortraits';

interface PersonAvatarProps {
  name: string;
  role?: CreditRole;
  fallbackCoverUrl?: string;
  className?: string;
  shape?: 'circle' | 'rounded' | 'square';
  eager?: boolean;
}

const MONOGRAM_GRADIENTS = [
  'from-amber-700/80 via-stone-900 to-stone-950',
  'from-orange-800/75 via-zinc-900 to-neutral-950',
  'from-rose-900/75 via-stone-900 to-neutral-950',
  'from-emerald-900/70 via-stone-900 to-neutral-950',
  'from-indigo-900/70 via-slate-900 to-neutral-950',
  'from-yellow-800/70 via-stone-900 to-neutral-950',
];

function getInitials(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '♪';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_GRADIENTS[hash % MONOGRAM_GRADIENTS.length];
}

/**
 * Lightweight, zero-broken-image portrait avatar for Heroes, Heroines, Music Directors, and Singers.
 * Uses cached batched Wikipedia thumbnails with face-safe `object-top` framing, falling back to
 * the person's top YouTube artwork or a clean typographic monogram.
 */
export const PersonAvatar: React.FC<PersonAvatarProps> = ({
  name,
  role,
  fallbackCoverUrl,
  className = 'w-16 h-16',
  shape = 'rounded',
  eager = false,
}) => {
  const cached = getCachedPortrait(name);
  const [portraitUrl, setPortraitUrl] = useState<string | null>(
    cached !== undefined ? cached : null
  );
  const [imgFailed, setImgFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setFallbackFailed(false);
    const existing = getCachedPortrait(name);
    if (existing !== undefined) {
      setPortraitUrl(existing);
      return;
    }
    let active = true;
    void prefetchPersonPortraits([{ name, role }]).then((res) => {
      if (!active) return;
      const key = name.trim().toLowerCase().replace(/\s+/g, ' ');
      if (key in res) {
        setPortraitUrl(res[key] ?? null);
      }
    });
    return () => {
      active = false;
    };
  }, [name, role]);

  const shapeClass =
    shape === 'circle' ? 'rounded-full' : shape === 'square' ? 'rounded-none' : 'rounded-xl';

  const activeSrc =
    portraitUrl && !imgFailed
      ? portraitUrl
      : fallbackCoverUrl && !fallbackFailed
      ? fallbackCoverUrl
      : null;

  const isPortrait = Boolean(portraitUrl && !imgFailed);

  if (!activeSrc) {
    return (
      <div
        aria-label={name}
        className={`${className} ${shapeClass} bg-gradient-to-br ${pickGradient(
          name
        )} flex items-center justify-center select-none overflow-hidden`}
      >
        <span className="font-headline text-[clamp(1rem,28%,1.75rem)] font-bold tracking-tight text-white/85">
          {getInitials(name)}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`${className} ${shapeClass} relative overflow-hidden bg-elevated`}
    >
      <img
        src={activeSrc}
        alt={name}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (isPortrait) {
            setImgFailed(true);
          } else {
            setFallbackFailed(true);
          }
        }}
        className={`w-full h-full object-cover ${
          isPortrait ? 'object-top' : 'object-center'
        }`}
      />
    </div>
  );
};

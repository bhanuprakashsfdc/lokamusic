import React, { useMemo, useState } from 'react';
import fallbackArtwork from '../assets/images/cover_midnight_echoes_1796650479913.jpg';
import { MaterialIcon } from './MaterialIcon';

interface ArtworkImgProps {
  src: string;
  alt: string;
  className?: string;
}

const YT_THUMB_RE = /^https?:\/\/(?:i\.ytimg\.com|img\.youtube\.com)\/vi\/([a-zA-Z0-9_-]{11})\//i;
const EXPIRED_STITCH_RE = /^https?:\/\/lh3\.googleusercontent\.com\/aida\//i;

function buildCandidateUrls(src: string): string[] {
  const trimmed = (src || '').trim();
  if (!trimmed || EXPIRED_STITCH_RE.test(trimmed)) {
    return [fallbackArtwork];
  }

  const ytMatch = trimmed.match(YT_THUMB_RE);
  if (ytMatch) {
    const id = ytMatch[1];
    const candidates = [
      trimmed,
      `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
      `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      `https://img.youtube.com/vi/${id}/mqdefault.jpg`,
      `https://i.ytimg.com/vi/${id}/0.jpg`,
      fallbackArtwork,
    ];
    return Array.from(new Set(candidates));
  }

  return [trimmed, fallbackArtwork];
}

export const ArtworkImg: React.FC<ArtworkImgProps> = ({ src, alt, className = '' }) => {
  const candidates = useMemo(() => buildCandidateUrls(src), [src]);
  const [fallbackState, setFallbackState] = useState<{
    src: string;
    idx: number;
    exhausted: boolean;
  }>({ src, idx: 0, exhausted: false });

  // Synchronously reset whenever `src` changes so there is never a stale error state or flash
  const activeIdx = fallbackState.src === src ? fallbackState.idx : 0;
  const isExhausted = fallbackState.src === src ? fallbackState.exhausted : false;

  const advanceFallback = () => {
    setFallbackState((prev) => {
      const currentIdx = prev.src === src ? prev.idx : 0;
      if (currentIdx + 1 < candidates.length) {
        return { src, idx: currentIdx + 1, exhausted: false };
      }
      return { src, idx: currentIdx, exhausted: true };
    });
  };

  const activeSrc = candidates[activeIdx];

  if (isExhausted || !activeSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-brand-primary/30 via-elevated to-surface flex items-center justify-center text-brand-primary ${className}`}
      >
        <MaterialIcon name="graphic_eq" filled className="text-[28px]" />
      </div>
    );
  }

  const isYouTubeHost = YT_THUMB_RE.test(activeSrc);

  return (
    <img
      key={activeSrc}
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={(e) => {
        // YouTube returns a 120x90 grey placeholder with HTTP 200 for unavailable thumbnails
        if (isYouTubeHost) {
          const img = e.currentTarget;
          if (img.naturalWidth <= 120 && img.naturalHeight <= 90) {
            advanceFallback();
          }
        }
      }}
      onError={advanceFallback}
      className={className}
    />
  );
};

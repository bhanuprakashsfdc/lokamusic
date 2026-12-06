import React, { useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface ArtworkImgProps {
  src: string;
  alt: string;
  className?: string;
}

export const ArtworkImg: React.FC<ArtworkImgProps> = ({ src, alt, className = '' }) => {
  const [errored, setErrored] = useState(false);

  if (errored || !src) {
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

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { isSafeDisplayUrl } from '../utils/format.ts';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[4/3]',
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = isSafeDisplayUrl(src) ? src : '';

  if (failed || !validSrc) {
    return (
      <div
        className={`${aspectClassName} flex flex-col items-center justify-center bg-gradient-to-br from-[#F3ECE2] via-[#FAF6F0] to-[#EAE0D2] px-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sparkles className="mb-2 h-5 w-5 text-[#9A7228]" aria-hidden="true" />
        <p className="font-serif text-base font-semibold text-[#1F171A] line-clamp-2">
          {alt}
        </p>
        <p className="mt-1 text-xs text-[#5C4D52]">Vintage Heirloom Saree</p>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${aspectClassName} w-full object-cover ${className}`}
    />
  );
}

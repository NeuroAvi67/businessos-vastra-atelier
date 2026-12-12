import { useState } from 'react';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function MediaImage({ src, alt, className = '', fallbackTitle }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE5] text-[#5E5C56] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-editorial text-lg text-[#141413]">{fallbackTitle || 'Vastra Atelier'}</span>
        <span className="text-xs mt-1 text-[#5E5C56]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

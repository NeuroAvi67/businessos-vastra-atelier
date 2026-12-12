import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import type { Locale } from '../types';
import { t } from '../lib/i18n';
import { MediaImage } from './MediaImage';

interface CinematicIntroProps {
  brandName: string;
  heroImageUrl: string;
  headline: string;
  locale: Locale;
  onEnter: () => void;
}

export function CinematicIntro({
  brandName,
  heroImageUrl,
  headline,
  locale,
  onEnter,
}: CinematicIntroProps) {
  const shouldReduceMotion = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset({ x: nx * -14, y: ny * -10 });
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      className="fixed inset-0 z-50 bg-[#141413] text-[#FAF9F6] overflow-hidden flex flex-col justify-between"
      data-testid="cinematic-intro"
    >
      <motion.div
        className="absolute inset-0 pointer-events-none"
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 1.06 }}
        animate={
          shouldReduceMotion
            ? { opacity: 0.72 }
            : { opacity: 0.72, scale: 1.02, x: offset.x, y: offset.y }
        }
        transition={{ duration: shouldReduceMotion ? 0 : 1.1, ease: [0.16, 1, 0.3, 1] }}
      >
        <MediaImage
          src={heroImageUrl}
          alt={brandName}
          fallbackTitle={brandName}
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141413]/90 via-[#141413]/35 to-[#141413]/45" />
      </motion.div>

      <header className="relative z-10 flex items-center justify-between px-6 md:px-12 py-6">
        <motion.span
          initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-sm tracking-[0.26em] uppercase font-medium"
        >
          {brandName}
        </motion.span>
        <button
          type="button"
          onClick={onEnter}
          className="text-xs tracking-[0.16em] uppercase text-[#E5E3DC] hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
        >
          {t(locale, 'skipIntro')}
        </button>
      </header>

      <main className="relative z-10 px-6 md:px-12 pb-14 md:pb-20 max-w-4xl space-y-6">
        <motion.p
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: shouldReduceMotion ? 0 : 0.15 }}
          className="text-xs tracking-[0.22em] uppercase text-[#D8CEBE]"
        >
          {t(locale, 'introTagline')}
        </motion.p>

        <motion.h1
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: shouldReduceMotion ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="font-editorial text-4xl md:text-6xl leading-[1.08] font-normal text-white"
        >
          {headline}
        </motion.h1>

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: shouldReduceMotion ? 0 : 0.4 }}
          className="pt-2"
        >
          <button
            type="button"
            onClick={onEnter}
            className="inline-flex items-center gap-3 px-7 py-3.5 bg-[#FAF9F6] text-[#141413] text-sm font-medium tracking-wide hover:bg-[#EFECE5] transition-colors whitespace-nowrap"
          >
            <span>{t(locale, 'enterStorefront')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </motion.div>
      </main>
    </div>
  );
}

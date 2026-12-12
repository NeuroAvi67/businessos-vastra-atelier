import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { Locale, WebsiteSetting } from '../types';
import { t } from '../lib/i18n';

export type ActiveRoute =
  | 'home'
  | 'catalogue'
  | 'product'
  | 'checkout'
  | 'account'
  | 'about'
  | 'contact'
  | 'tracking'
  | 'admin';

interface StorefrontHeaderProps {
  settings: WebsiteSetting;
  locale: Locale;
  onToggleLocale: (next: Locale) => void;
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  cartCount: number;
  onOpenCart: () => void;
  showAnnouncement: boolean;
  onDismissAnnouncement: () => void;
}

export function StorefrontHeader({
  settings,
  locale,
  onToggleLocale,
  activeRoute,
  onNavigate,
  cartCount,
  onOpenCart,
  showAnnouncement,
  onDismissAnnouncement,
}: StorefrontHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { route: ActiveRoute; label: string }[] = [
    { route: 'catalogue', label: t(locale, 'navShop') },
    { route: 'home', label: t(locale, 'navCollections') },
    { route: 'about', label: t(locale, 'navStory') },
    { route: 'account', label: t(locale, 'navAccount') },
    { route: 'admin', label: t(locale, 'navAdmin') },
  ];

  const announcement = locale === 'hi' ? settings.announcementHi : settings.announcementEn;

  return (
    <div className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E3DC]">
      {showAnnouncement && (
        <div className="bg-[#141413] text-[#FAF9F6] px-4 md:px-10 h-8 flex items-center justify-between text-xs">
          <span className="truncate pr-4">{announcement}</span>
          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-1.5" role="group" aria-label="Language">
              <button
                type="button"
                onClick={() => onToggleLocale('en')}
                className={`px-1.5 py-0.5 transition-colors whitespace-nowrap ${
                  locale === 'en' ? 'text-white underline underline-offset-4' : 'text-[#A8A69E] hover:text-white'
                }`}
              >
                EN
              </button>
              <span aria-hidden="true" className="text-[#5E5C56]">/</span>
              <button
                type="button"
                onClick={() => onToggleLocale('hi')}
                className={`px-1.5 py-0.5 transition-colors whitespace-nowrap ${
                  locale === 'hi' ? 'text-white underline underline-offset-4' : 'text-[#A8A69E] hover:text-white'
                }`}
              >
                हिन्दी
              </button>
            </div>
            <button
              type="button"
              onClick={onDismissAnnouncement}
              aria-label="Dismiss announcement"
              className="text-[#A8A69E] hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Strict 3-zone Top Bar Contract */}
      <header className="max-w-7xl mx-auto px-4 md:px-10 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-editorial text-lg md:text-xl tracking-[0.14em] uppercase text-[#141413] whitespace-nowrap shrink-0 text-left"
        >
          {settings.brandName}
        </button>

        <nav className="hidden md:flex items-center gap-8 text-sm text-[#5E5C56]" aria-label="Primary">
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.route &&
              !(item.route === 'home' && activeRoute === 'home');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onNavigate(item.route);
                  if (item.route === 'home') {
                    setTimeout(() => {
                      document.getElementById('collections-section')?.scrollIntoView({ behavior: 'smooth' });
                    }, 50);
                  }
                }}
                className={`whitespace-nowrap shrink-0 transition-colors underline-offset-8 hover:text-[#141413] hover:underline ${
                  isActive ? 'text-[#141413] underline font-medium' : ''
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium tracking-wide bg-[#141413] text-[#FAF9F6] hover:bg-[#2A2A28] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              {t(locale, 'bag')} ({cartCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 text-[#141413] border border-[#E5E3DC]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <nav className="md:hidden border-t border-[#E5E3DC] bg-[#FAF9F6] px-4 py-4 flex flex-col gap-3" aria-label="Mobile Navigation">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                onNavigate(item.route);
                setMobileMenuOpen(false);
              }}
              className="text-left py-2 text-sm text-[#141413] border-b border-[#EFECE5] last:border-b-0"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onNavigate('contact');
              setMobileMenuOpen(false);
            }}
            className="text-left py-2 text-sm text-[#5E5C56]"
          >
            {t(locale, 'navContact')}
          </button>
        </nav>
      )}
    </div>
  );
}

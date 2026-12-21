import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { SiteConfig } from '../../types';
import { isSafeMediaUrl } from '../../lib/utils';

interface PublicHeaderProps {
  config: SiteConfig;
  onBookClick: () => void;
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({ config, onBookClick }) => {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems = [
    { label: 'About', href: '#about', visible: config.sectionVisibility.about },
    { label: 'Facilities', href: '#facilities', visible: config.sectionVisibility.facilities },
    { label: 'Gallery', href: '#gallery', visible: config.sectionVisibility.gallery },
    { label: 'Videos', href: '#videos', visible: config.sectionVisibility.videos },
    { label: 'Contact', href: '#contact', visible: config.sectionVisibility.contact },
  ].filter((item) => item.visible);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
        scrolled || menuOpen
          ? 'bg-[#2E0B10]/95 backdrop-blur-md border-b border-[#C9A24B]/25'
          : 'bg-gradient-to-b from-[#1C0709]/80 via-[#1C0709]/35 to-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 md:h-20 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="flex items-center gap-2.5 text-[#FAF7F2] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C9A24B]"
        >
          {isSafeMediaUrl(config.logoUrl) && (
            <img
              src={config.logoUrl}
              alt={config.brandName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain"
            />
          )}
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-[#F3E5C8]">
            {config.brandName}
          </span>
        </a>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#F5EFE4]/90"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 py-1 hover:text-[#E5C57B] transition-colors border-b border-transparent hover:border-[#E5C57B]/70"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBookClick}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-sm gold-button whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C57B]"
          >
            Book Hall
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#F3E5C8] hover:text-white cursor-pointer"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden bg-[#2E0B10] border-t border-[#C9A24B]/20 px-6 py-5 space-y-1 animate-kvs-fade">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="block py-3 text-base font-medium text-[#FAF7F2] hover:text-[#E5C57B] border-b border-white/10 last:border-b-0"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-4">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBookClick();
              }}
              className="w-full py-3 text-sm font-semibold rounded-sm gold-button cursor-pointer"
            >
              Book Your Hall
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

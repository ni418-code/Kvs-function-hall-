import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { GALLERY_CATEGORIES, type GalleryCategory, type GalleryItem } from '../../types';
import { SafeImage } from '../SafeImage';

interface GallerySectionProps {
  items: GalleryItem[];
}

export const GallerySection: React.FC<GallerySectionProps> = ({ items }) => {
  const [activeCategory, setActiveCategory] = useState<'All' | GalleryCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visibleCategories = GALLERY_CATEGORIES.filter((cat) =>
    items.some((item) => item.category === cat),
  );

  const filtered =
    activeCategory === 'All'
      ? items
      : items.filter((item) => item.category === activeCategory);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length,
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [lightboxIndex, filtered.length]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <section id="gallery" className="py-20 md:py-28 bg-[#FAF7F2] border-t border-[#E6DAC6]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
              Photo Gallery
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-[#380D12]"
              style={{ textWrap: 'balance' }}
            >
              Inside KVS Function Hall
            </h2>
          </div>

          {items.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5 bg-[#F1E6D4]/70 p-1 rounded-sm"
              role="tablist"
              aria-label="Filter gallery by category"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'All'}
                onClick={() => {
                  setActiveCategory('All');
                  setLightboxIndex(null);
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === 'All'
                    ? 'bg-[#4A1219] text-[#FAF7F2]'
                    : 'text-[#4A1219]/80 hover:text-[#380D12]'
                }`}
              >
                All
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat}
                  onClick={() => {
                    setActiveCategory(cat);
                    setLightboxIndex(null);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#4A1219] text-[#FAF7F2]'
                      : 'text-[#4A1219]/80 hover:text-[#380D12]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="border border-[#E5DAC8] bg-white/70 p-12 text-center">
            <p className="font-display text-2xl text-[#4A1219] mb-2">
              Gallery photos are being updated
            </p>
            <p className="text-sm text-[#6B5650]">
              New photographs added by our management team will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
            {filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className={`group relative overflow-hidden bg-[#2E0B10] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88A3B] ${
                  idx === 0 && filtered.length >= 4 ? 'sm:col-span-2 lg:col-span-2 aspect-[16/9]' : 'aspect-[4/3]'
                }`}
              >
                <SafeImage
                  src={item.imageUrl}
                  alt={item.altText || item.title}
                  fallbackTitle={item.title}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C0709]/85 via-[#1C0709]/20 to-transparent opacity-90 group-hover:opacity-100 transition-opacity" />
                <div className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#1C0709]/55 text-[#F3E5C8] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Expand className="w-4 h-4" />
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-5">
                  <p className="text-xs text-[#E5C57B] mb-1">
                    {item.category}
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-medium text-[#FAF7F2] leading-snug">
                    {item.title}
                  </h3>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Full-Screen Lightbox */}
      {activePhoto && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#140507]/95 flex items-center justify-center p-4 sm:p-8 animate-kvs-fade"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close lightbox"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 w-11 h-11 rounded-full bg-white/10 text-[#FAF7F2] hover:bg-white/20 flex items-center justify-center cursor-pointer z-10"
          >
            <X className="w-5 h-5" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length);
                }}
                aria-label="Previous image"
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 text-[#FAF7F2] hover:bg-white/20 flex items-center justify-center cursor-pointer z-10"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % filtered.length);
                }}
                aria-label="Next image"
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 text-[#FAF7F2] hover:bg-white/20 flex items-center justify-center cursor-pointer z-10"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            className="max-w-5xl w-full flex flex-col items-center animate-kvs-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-h-[75vh] flex items-center justify-center overflow-hidden bg-black/30">
              <SafeImage
                src={activePhoto.imageUrl}
                alt={activePhoto.altText || activePhoto.title}
                fallbackTitle={activePhoto.title}
                loading="eager"
                className="max-h-[75vh] w-auto max-w-full object-contain"
              />
            </div>
            <div className="w-full mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[#FAF7F2]">
              <div>
                <h3 className="font-display text-2xl font-medium">{activePhoto.title}</h3>
                {activePhoto.description && (
                  <p className="text-sm text-[#E8DFD1]/80 mt-0.5">{activePhoto.description}</p>
                )}
              </div>
              <p className="text-xs text-[#E5C57B] font-mono-tabular whitespace-nowrap shrink-0">
                {activePhoto.category} · {lightboxIndex + 1} / {filtered.length}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

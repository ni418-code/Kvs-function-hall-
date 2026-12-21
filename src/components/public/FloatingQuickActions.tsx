import React from 'react';
import { CalendarDays, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { SiteConfig } from '../../types';
import { buildTelLink, buildWhatsAppLink, isSafeMediaUrl } from '../../lib/utils';

interface FloatingQuickActionsProps {
  config: SiteConfig;
  onBookClick: () => void;
}

export const FloatingQuickActions: React.FC<FloatingQuickActionsProps> = ({
  config,
  onBookClick,
}) => {
  const telHref = buildTelLink(config.phone);
  const whatsappHref = buildWhatsAppLink(
    config.whatsapp,
    config.whatsappMessage ||
      'Hello KVS Function Hall, I would like to know more about hall booking.',
  );
  const mapsHref = isSafeMediaUrl(config.mapsUrl)
    ? config.mapsUrl
    : 'https://maps.app.goo.gl/AigDCoUNKURtT9we7';

  return (
    <div
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col gap-2.5 items-end"
      role="region"
      aria-label="Quick venue actions"
    >
      <a
        href={telHref}
        aria-label={`Call KVS Function Hall at ${config.phone}`}
        className="group flex items-center gap-2 focus-visible:outline-none"
      >
        <span className="hidden sm:inline-block px-2.5 py-1 text-xs font-medium bg-[#2E0B10]/95 text-[#FAF7F2] rounded-sm opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md">
          Call
        </span>
        <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#4A1219] text-[#F3E5C8] border border-[#C9A24B]/60 shadow-lg flex items-center justify-center hover:bg-[#380D12] hover:scale-105 transition-transform">
          <Phone className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.8} />
        </span>
      </a>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp with KVS Function Hall"
        className="group flex items-center gap-2 focus-visible:outline-none"
      >
        <span className="hidden sm:inline-block px-2.5 py-1 text-xs font-medium bg-[#2E0B10]/95 text-[#FAF7F2] rounded-sm opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md">
          WhatsApp
        </span>
        <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#1C6B43] text-white border border-white/25 shadow-lg flex items-center justify-center hover:bg-[#155434] hover:scale-105 transition-transform">
          <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.8} />
        </span>
      </a>

      <a
        href={mapsHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Get Directions to KVS Function Hall on Google Maps"
        className="group flex items-center gap-2 focus-visible:outline-none"
      >
        <span className="hidden sm:inline-block px-2.5 py-1 text-xs font-medium bg-[#2E0B10]/95 text-[#FAF7F2] rounded-sm opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md">
          Get Directions
        </span>
        <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#2E0B10] text-[#E5C57B] border border-[#C9A24B]/60 shadow-lg flex items-center justify-center hover:bg-[#4A1219] hover:scale-105 transition-transform">
          <MapPin className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.8} />
        </span>
      </a>

      <button
        type="button"
        onClick={onBookClick}
        aria-label="Book KVS Function Hall"
        className="group flex items-center gap-2 cursor-pointer focus-visible:outline-none"
      >
        <span className="hidden sm:inline-block px-2.5 py-1 text-xs font-medium bg-[#2E0B10]/95 text-[#FAF7F2] rounded-sm opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md">
          Book Hall
        </span>
        <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full gold-button border border-[#F3E5C8]/60 shadow-lg flex items-center justify-center hover:scale-105 transition-transform">
          <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.9} />
        </span>
      </button>
    </div>
  );
};

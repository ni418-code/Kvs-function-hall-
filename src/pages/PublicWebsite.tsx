import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Car,
  Check,
  Clock,
  Flower2,
  Lamp,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Users,
  Utensils,
  Wind,
} from 'lucide-react';
import type { SiteConfig } from '../types';
import { fetchPublicVenueData, type PublicVenueData } from '../lib/firestoreService';
import {
  buildTelLink,
  buildWhatsAppLink,
  isSafeMediaUrl,
} from '../lib/utils';
import { DEFAULT_IMAGES, DEFAULT_SITE_CONFIG } from '../lib/defaults';
import { PublicHeader } from '../components/public/PublicHeader';
import { FloatingQuickActions } from '../components/public/FloatingQuickActions';
import { GallerySection } from '../components/public/GallerySection';
import { VideoSection } from '../components/public/VideoSection';
import { BookingSection } from '../components/public/BookingSection';
import { SafeImage } from '../components/SafeImage';

const FACILITY_ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  Users,
  Car,
  Sparkles,
  Utensils,
  Wind,
  Flower2,
  Lamp,
};

interface PublicWebsiteProps {
  onNavigateAdmin: () => void;
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({ onNavigateAdmin }) => {
  const [data, setData] = useState<PublicVenueData>({
    config: DEFAULT_SITE_CONFIG,
    facilities: [],
    occasions: [],
    gallery: [],
    videos: [],
    testimonials: [],
    availability: [],
    bookedSlots: [],
    isInitialized: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchPublicVenueData().then((res) => {
      if (!active) return;
      setData(res);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const config: SiteConfig = data.config;

  // Apply dynamic theme tokens & SEO tags from admin settings
  useEffect(() => {
    const root = document.documentElement;
    if (config.theme?.primaryGold) root.style.setProperty('--kvs-gold', config.theme.primaryGold);
    if (config.theme?.deepMaroon) root.style.setProperty('--kvs-maroon', config.theme.deepMaroon);
    if (config.theme?.ivoryBg) root.style.setProperty('--kvs-ivory', config.theme.ivoryBg);
    if (config.theme?.champagneSurface) root.style.setProperty('--kvs-champagne', config.theme.champagneSurface);
    if (config.theme?.displayFont) {
      root.style.setProperty('--kvs-font-display', `"${config.theme.displayFont}", Georgia, serif`);
    }

    if (config.seoTitle) {
      document.title = config.seoTitle;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && config.seoDescription) {
      metaDesc.setAttribute('content', config.seoDescription);
    }
  }, [config]);

  const scrollToBooking = () => {
    const el = document.getElementById('booking');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToExplore = () => {
    const el = document.getElementById('about') || document.getElementById('gallery');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const telHref = buildTelLink(config.phone);
  const whatsappHref = buildWhatsAppLink(
    config.whatsapp,
    config.whatsappMessage ||
      'Hello KVS Function Hall, I would like to know more about hall booking.',
  );
  const mapsHref = isSafeMediaUrl(config.mapsUrl)
    ? config.mapsUrl
    : 'https://maps.app.goo.gl/AigDCoUNKURtT9we7';

  const heroImg = isSafeMediaUrl(config.heroImageUrl)
    ? config.heroImageUrl
    : DEFAULT_IMAGES.heroHall;
  const aboutImg = isSafeMediaUrl(config.aboutImageUrl)
    ? config.aboutImageUrl
    : DEFAULT_IMAGES.exterior;

  return (
    <div id="top" className="min-h-screen bg-[var(--kvs-ivory)] text-[#2A1416]">
      <PublicHeader config={config} onBookClick={scrollToBooking} />

      <main>
        {/* 1. Full-Screen Luxury Hero */}
        <section className="relative min-h-[100svh] flex items-center justify-center overflow-hidden bg-[#1C0709]">
          {isSafeMediaUrl(config.heroVideoUrl) ? (
            <video
              src={config.heroVideoUrl}
              autoPlay
              loop
              muted
              playsInline
              poster={heroImg}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <SafeImage
              src={heroImg}
              alt={`${config.brandName} grand banquet hall interior`}
              fallbackTitle={config.brandName}
              loading="eager"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}

          {/* Measured multi-stop scrim guaranteeing >= 4.5:1 text contrast */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#1C0709]/70 via-[#1C0709]/50 to-[#1C0709]/85" />

          <div className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 pt-20 pb-16 text-center">
            <p className="text-xs sm:text-sm font-medium tracking-[0.28em] text-[#E5C57B] mb-5 uppercase">
              {config.brandName}
            </p>
            <h1
              className="font-display font-semibold text-[#FAF7F2] leading-[1.08] tracking-tight"
              style={{
                fontSize: 'clamp(2.5rem, 5.2vw, 4.5rem)',
                textWrap: 'balance',
              }}
            >
              {config.heroHeading}
            </h1>
            <p className="mt-6 text-base sm:text-lg text-[#F3EAE0]/90 max-w-2xl mx-auto leading-relaxed">
              {config.heroSubheading}
            </p>

            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={scrollToBooking}
                className="w-full sm:w-auto px-8 py-3.5 text-sm font-semibold rounded-sm gold-button whitespace-nowrap cursor-pointer"
              >
                Book Your Hall
              </button>
              <button
                type="button"
                onClick={scrollToExplore}
                className="w-full sm:w-auto px-8 py-3.5 text-sm font-medium rounded-sm border border-[#E5C57B]/70 text-[#FAF7F2] hover:bg-[#FAF7F2]/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                Explore Our Venue
              </button>
            </div>
          </div>
        </section>

        {/* 2. About Us — Featuring Authentic Exterior Photo */}
        {config.sectionVisibility.about && (
          <section id="about" className="py-20 md:py-28 bg-[var(--kvs-ivory)]">
            <div className="max-w-7xl mx-auto px-5 sm:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
                <div className="lg:col-span-6">
                  <div className="h-full min-h-[340px] sm:min-h-[420px] overflow-hidden bg-[#2E0B10] border border-[#E2D4BD]">
                    <SafeImage
                      src={aboutImg}
                      alt={`${config.brandName} exterior architecture`}
                      fallbackTitle={config.brandName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
                    About {config.brandName}
                  </p>
                  <h2
                    className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-[#380D12] leading-tight"
                    style={{ textWrap: 'balance' }}
                  >
                    {config.aboutTitle}
                  </h2>
                  <p className="mt-6 text-base text-[#4A3531] leading-relaxed">
                    {config.aboutDescription}
                  </p>
                  {config.aboutSecondary && (
                    <p className="mt-4 text-base text-[#6B5650] leading-relaxed">
                      {config.aboutSecondary}
                    </p>
                  )}

                  <div className="mt-8 pt-6 border-t border-[#E2D4BD] flex flex-wrap items-center gap-6 text-sm text-[#4A1219]">
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-2 font-medium hover:text-[#8E6A2C] transition-colors font-mono-tabular"
                    >
                      <Phone className="w-4 h-4 text-[#B88A3B]" />
                      +91 {config.phone}
                    </a>
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 font-medium hover:text-[#8E6A2C] transition-colors"
                    >
                      <MapPin className="w-4 h-4 text-[#B88A3B]" />
                      View Location
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 3. Why Choose Us */}
        {config.sectionVisibility.whyChoose && (
          <section className="py-18 md:py-24 bg-[#F4ECE0] border-y border-[#E6DAC6]">
            <div className="max-w-7xl mx-auto px-5 sm:px-8">
              <div className="max-w-2xl mb-12">
                <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
                  Why Choose Us
                </p>
                <h2
                  className="font-display text-3xl sm:text-4xl font-semibold text-[#380D12]"
                  style={{ textWrap: 'balance' }}
                >
                  {config.whyChooseTitle}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                {config.whyChooseItems.map((item, idx) => (
                  <div
                    key={`${item.title}-${idx}`}
                    className="border-t border-[#C9A24B]/60 pt-5"
                  >
                    <p className="font-mono-tabular text-xs text-[#8E6A2C] mb-3">
                      0{idx + 1}
                    </p>
                    <h3 className="font-display text-2xl font-medium text-[#380D12] mb-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#6B5650] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 4. Events & Celebrations */}
        {config.sectionVisibility.occasions && data.occasions.length > 0 && (
          <section id="occasions" className="py-20 md:py-28 bg-[var(--kvs-ivory)]">
            <div className="max-w-7xl mx-auto px-5 sm:px-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
                <div>
                  <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
                    Events & Celebrations
                  </p>
                  <h2
                    className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-[#380D12]"
                    style={{ textWrap: 'balance' }}
                  >
                    Occasions Hosted Here
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={scrollToBooking}
                  className="self-start md:self-auto inline-flex items-center gap-2 text-sm font-medium text-[#4A1219] border-b border-[#B88A3B] pb-1 hover:text-[#8E6A2C] transition-colors cursor-pointer"
                >
                  Enquire for your event
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.occasions.map((occ) => (
                  <article
                    key={occ.id}
                    className="bg-white border border-[#E5DAC8] overflow-hidden flex flex-col"
                  >
                    {occ.imageUrl && isSafeMediaUrl(occ.imageUrl) && (
                      <div className="aspect-[16/10] bg-[#2E0B10] overflow-hidden">
                        <SafeImage
                          src={occ.imageUrl}
                          alt={occ.title}
                          fallbackTitle={occ.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col">
                      <h3 className="font-display text-2xl font-medium text-[#380D12]">
                        {occ.title}
                      </h3>
                      {occ.description && (
                        <p className="text-sm text-[#6B5650] mt-2 leading-relaxed">
                          {occ.description}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 5. Confirmed Hall Facilities (Only admin-confirmed items are shown!) */}
        {config.sectionVisibility.facilities && (
          <section
            id="facilities"
            className="py-20 md:py-24 bg-[#F4ECE0] border-t border-[#E6DAC6]"
          >
            <div className="max-w-7xl mx-auto px-5 sm:px-8">
              <div className="max-w-2xl mb-10">
                <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
                  Hall Features & Facilities
                </p>
                <h2
                  className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-[#380D12]"
                  style={{ textWrap: 'balance' }}
                >
                  Verified Venue Amenities
                </h2>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-28 bg-[#FAF7F2]/70 border border-[#E5DAC8] animate-pulse"
                    />
                  ))}
                </div>
              ) : data.facilities.length === 0 ? (
                <div className="border border-[#DFD1BC] bg-[#FAF7F2] px-8 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div>
                    <h3 className="font-display text-2xl font-medium text-[#380D12]">
                      Detailed Facility Specifications Available on Request
                    </h3>
                    <p className="text-sm text-[#6B5650] mt-1.5 max-w-xl">
                      Call or message our venue team for confirmed hall capacity, parking, dining, air conditioning, stage, decoration, and lighting arrangements.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 shrink-0">
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#4A1219] text-[#FAF7F2] hover:bg-[#380D12] transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4" />
                      Call {config.phone}
                    </a>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-[#4A1219]/30 text-[#4A1219] hover:bg-[#F1E6D4] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {data.facilities.map((fac) => {
                    const Icon = FACILITY_ICONS[fac.icon] || Check;
                    return (
                      <div
                        key={fac.id}
                        className="bg-[#FAF7F2] border border-[#E2D4BD] p-6 flex flex-col"
                      >
                        <div className="flex items-start justify-between gap-4 mb-4">
                          <div className="w-10 h-10 bg-[#4A1219] text-[#E5C57B] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" strokeWidth={1.6} />
                          </div>
                          {fac.value && (
                            <span className="text-sm font-medium text-[#8E6A2C] font-mono-tabular text-right">
                              {fac.value}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-2xl font-medium text-[#380D12]">
                          {fac.name}
                        </h3>
                        {fac.description && (
                          <p className="text-sm text-[#6B5650] mt-2 leading-relaxed">
                            {fac.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 6. Photo Gallery */}
        {config.sectionVisibility.gallery && <GallerySection items={data.gallery} />}

        {/* 7. Video Gallery */}
        {config.sectionVisibility.videos && <VideoSection videos={data.videos} />}

        {/* 8. Customer Testimonials (Admin-curated only — zero fabricated reviews) */}
        {config.sectionVisibility.testimonials && (
          <section id="testimonials" className="py-20 md:py-24 bg-[var(--kvs-ivory)] border-t border-[#E6DAC6]">
            <div className="max-w-7xl mx-auto px-5 sm:px-8">
              <div className="max-w-2xl mb-12">
                <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
                  Testimonials
                </p>
                <h2
                  className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-[#380D12]"
                  style={{ textWrap: 'balance' }}
                >
                  Words From Our Hosts
                </h2>
              </div>

              {data.testimonials.length === 0 ? (
                <div className="border-y border-[#E2D4BD] py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-base text-[#6B5650] max-w-xl">
                    Verified guest reflections published by our management team will appear here. Recently hosted a celebration at {config.brandName}? We would love to hear from you.
                  </p>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#4A1219] border-b border-[#B88A3B] pb-1 whitespace-nowrap shrink-0 hover:text-[#8E6A2C]"
                  >
                    Share your experience
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {data.testimonials.map((t) => (
                    <blockquote
                      key={t.id}
                      className="bg-white border border-[#E5DAC8] p-7 flex flex-col justify-between"
                    >
                      <p className="font-display text-xl italic text-[#380D12] leading-relaxed">
                        “{t.quote}”
                      </p>
                      <footer className="mt-6 pt-4 border-t border-[#EFE5D5] text-sm">
                        <span className="font-semibold text-[#380D12] block">
                          {t.clientName}
                        </span>
                        {(t.eventType || t.eventDate) && (
                          <span className="text-xs text-[#7D665C]">
                            {[t.eventType, t.eventDate].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </footer>
                    </blockquote>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 9. Hall Booking Enquiry System */}
        {config.sectionVisibility.booking && (
          <BookingSection
            config={config}
            occasions={data.occasions}
            availability={data.availability}
            bookedSlots={data.bookedSlots}
          />
        )}

        {/* 10. Location & Contact */}
        {config.sectionVisibility.contact && (
          <section id="contact" className="py-20 md:py-28 bg-[var(--kvs-ivory)]">
            <div className="max-w-7xl mx-auto px-5 sm:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                <div className="lg:col-span-5 space-y-6">
                  <div>
                    <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
                      Location & Contact
                    </p>
                    <h2
                      className="font-display text-3xl sm:text-4xl font-semibold text-[#380D12]"
                      style={{ textWrap: 'balance' }}
                    >
                      Visit {config.brandName}
                    </h2>
                  </div>

                  <div className="space-y-5 pt-2 border-t border-[#E2D4BD]">
                    <div className="flex items-start gap-3.5">
                      <Phone className="w-5 h-5 text-[#B88A3B] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-[#7D665C]">Booking Enquiries</p>
                        <a
                          href={telHref}
                          className="text-base font-medium font-mono-tabular text-[#380D12] hover:text-[#8E6A2C]"
                        >
                          +91 {config.phone}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <MessageCircle className="w-5 h-5 text-[#1C6B43] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-[#7D665C]">WhatsApp</p>
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-base font-medium text-[#380D12] hover:text-[#1C6B43]"
                        >
                          Chat with us on WhatsApp
                        </a>
                      </div>
                    </div>

                    {config.email && (
                      <div className="flex items-start gap-3.5">
                        <Mail className="w-5 h-5 text-[#B88A3B] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs text-[#7D665C]">Email</p>
                          <a
                            href={`mailto:${config.email}`}
                            className="text-base font-medium text-[#380D12] hover:text-[#8E6A2C]"
                          >
                            {config.email}
                          </a>
                        </div>
                      </div>
                    )}

                    {config.address && (
                      <div className="flex items-start gap-3.5">
                        <MapPin className="w-5 h-5 text-[#B88A3B] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs text-[#7D665C]">Address</p>
                          <p className="text-sm text-[#380D12] leading-relaxed">
                            {config.address}
                          </p>
                        </div>
                      </div>
                    )}

                    {config.timings && (
                      <div className="flex items-start gap-3.5">
                        <Clock className="w-5 h-5 text-[#B88A3B] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs text-[#7D665C]">Visiting Hours</p>
                          <p className="text-sm text-[#380D12]">{config.timings}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2">
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-[#4A1219] text-[#FAF7F2] hover:bg-[#380D12] transition-colors"
                    >
                      <MapPin className="w-4 h-4 text-[#E5C57B]" />
                      Get Directions on Google Maps
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  {config.mapsEmbedUrl &&
                  config.mapsEmbedUrl.startsWith('https://www.google.com/maps/embed') ? (
                    <div className="aspect-[16/10] w-full border border-[#E2D4BD] bg-[#F1E6D4]">
                      <iframe
                        src={config.mapsEmbedUrl}
                        title={`${config.brandName} location map`}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        className="w-full h-full border-0"
                      />
                    </div>
                  ) : (
                    <div className="relative aspect-[16/10] w-full overflow-hidden border border-[#E2D4BD] bg-[#2E0B10]">
                      <SafeImage
                        src={DEFAULT_IMAGES.exterior}
                        alt={`${config.brandName} building location`}
                        fallbackTitle={config.brandName}
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1C0709]/85 via-[#1C0709]/35 to-transparent flex flex-col justify-end p-6 sm:p-8">
                        <p className="text-xs tracking-[0.16em] text-[#E5C57B] mb-1">
                          Google Maps
                        </p>
                        <h3 className="font-display text-2xl sm:text-3xl text-[#FAF7F2]">
                          Navigate directly to {config.brandName}
                        </h3>
                        <a
                          href={mapsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 self-start inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-sm gold-button"
                        >
                          Open Google Maps
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[#1F070A] text-[#E8DFD1] border-t border-[#C9A24B]/25">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 flex flex-col md:flex-row justify-between gap-10">
          <div className="max-w-sm">
            <span className="font-display text-2xl font-semibold text-[#F3E5C8]">
              {config.brandName}
            </span>
            <p className="text-sm text-[#D7CBB8]/80 mt-3 leading-relaxed">
              {config.footerText}
            </p>
          </div>

          <div className="flex flex-wrap gap-10 text-sm">
            <div>
              <h4 className="text-xs font-semibold tracking-[0.14em] text-[#E5C57B] mb-3">
                Explore
              </h4>
              <ul className="space-y-2 text-[#E8DFD1]/80">
                <li><a href="#about" className="hover:text-[#E5C57B]">About Us</a></li>
                <li><a href="#facilities" className="hover:text-[#E5C57B]">Facilities</a></li>
                <li><a href="#gallery" className="hover:text-[#E5C57B]">Photo Gallery</a></li>
                <li><a href="#videos" className="hover:text-[#E5C57B]">Video Gallery</a></li>
                <li><a href="#booking" className="hover:text-[#E5C57B]">Book Your Hall</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold tracking-[0.14em] text-[#E5C57B] mb-3">
                Connect
              </h4>
              <ul className="space-y-2 text-[#E8DFD1]/80">
                <li>
                  <a href={telHref} className="hover:text-[#E5C57B] font-mono-tabular">
                    +91 {config.phone}
                  </a>
                </li>
                <li>
                  <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="hover:text-[#E5C57B]">
                    WhatsApp Chat
                  </a>
                </li>
                <li>
                  <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="hover:text-[#E5C57B]">
                    Google Maps
                  </a>
                </li>
                {config.socialLinks?.instagram && isSafeMediaUrl(config.socialLinks.instagram) && (
                  <li>
                    <a href={config.socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-[#E5C57B]">
                      Instagram
                    </a>
                  </li>
                )}
                {config.socialLinks?.facebook && isSafeMediaUrl(config.socialLinks.facebook) && (
                  <li>
                    <a href={config.socialLinks.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-[#E5C57B]">
                      Facebook
                    </a>
                  </li>
                )}
                {config.socialLinks?.youtube && isSafeMediaUrl(config.socialLinks.youtube) && (
                  <li>
                    <a href={config.socialLinks.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-[#E5C57B]">
                      YouTube
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#C7B9A5]">
            <p>© {new Date().getFullYear()} {config.brandName}. All rights reserved.</p>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="hover:text-[#E5C57B] transition-colors cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>

      <FloatingQuickActions config={config} onBookClick={scrollToBooking} />
    </div>
  );
};

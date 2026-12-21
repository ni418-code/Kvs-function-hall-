export type SessionType = 'Morning' | 'Evening' | 'Full Day';

export type GalleryCategory =
  | 'Function Hall'
  | 'Weddings'
  | 'Decorations'
  | 'Stage Setup'
  | 'Dining'
  | 'Events';

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  'Function Hall',
  'Weddings',
  'Decorations',
  'Stage Setup',
  'Dining',
  'Events',
];

export const SESSION_OPTIONS: SessionType[] = ['Morning', 'Evening', 'Full Day'];

export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export interface WhyChooseItem {
  title: string;
  description: string;
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  youtube?: string;
}

export interface ThemeConfig {
  primaryGold: string;
  deepMaroon: string;
  ivoryBg: string;
  champagneSurface: string;
  displayFont: 'Cormorant Garamond' | 'Playfair Display' | 'Cinzel';
}

export interface SectionVisibility {
  about: boolean;
  whyChoose: boolean;
  occasions: boolean;
  facilities: boolean;
  gallery: boolean;
  videos: boolean;
  testimonials: boolean;
  booking: boolean;
  contact: boolean;
}

export interface SiteConfig {
  brandName: string;
  seoTitle: string;
  seoDescription: string;
  heroHeading: string;
  heroSubheading: string;
  heroImageUrl: string;
  heroVideoUrl: string;
  logoUrl: string;
  aboutTitle: string;
  aboutDescription: string;
  aboutSecondary: string;
  aboutImageUrl: string;
  whyChooseTitle: string;
  whyChooseItems: WhyChooseItem[];
  phone: string;
  whatsapp: string;
  whatsappMessage: string;
  email: string;
  address: string;
  timings: string;
  mapsUrl: string;
  mapsEmbedUrl: string;
  footerText: string;
  socialLinks: SocialLinks;
  theme: ThemeConfig;
  sectionVisibility: SectionVisibility;
}

export interface FacilityItem {
  id: string;
  name: string;
  description: string;
  value: string;
  icon: string;
  confirmed: boolean;
  order: number;
}

export interface OccasionItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  enabled: boolean;
  order: number;
}

export interface GalleryItem {
  id: string;
  title: string;
  description: string;
  category: GalleryCategory;
  imageUrl: string;
  altText: string;
  order: number;
  published: boolean;
  createdAt?: unknown;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  videoType: 'upload' | 'url' | 'youtube';
  videoUrl: string;
  thumbnailUrl: string;
  order: number;
  published: boolean;
  createdAt?: unknown;
}

export interface TestimonialItem {
  id: string;
  clientName: string;
  eventType: string;
  eventDate: string;
  quote: string;
  published: boolean;
  order: number;
  createdAt?: unknown;
}

export interface AvailabilitySlot {
  id: string;
  date: string;
  session: SessionType;
  status: 'available' | 'blocked';
  note: string;
}

export interface BookedSlot {
  id: string;
  date: string;
  session: SessionType;
  bookingRef: string;
  status: 'confirmed';
}

export interface BookingEnquiry {
  id: string;
  enquiryId: string;
  customerName: string;
  mobile: string;
  whatsapp: string;
  email?: string;
  eventType: string;
  eventDate: string;
  session: SessionType;
  expectedGuests: number;
  requirements?: string;
  status: BookingStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

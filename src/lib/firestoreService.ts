import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_FACILITIES,
  DEFAULT_GALLERY,
  DEFAULT_OCCASIONS,
  DEFAULT_SITE_CONFIG,
  DEFAULT_VIDEOS,
} from './defaults';
import { hasSessionConflict, makeSlotDocId } from './utils';
import type {
  AvailabilitySlot,
  BookedSlot,
  BookingEnquiry,
  BookingStatus,
  FacilityItem,
  GalleryItem,
  OccasionItem,
  SessionType,
  SiteConfig,
  TestimonialItem,
  VideoItem,
} from '../types';

export interface PublicVenueData {
  config: SiteConfig;
  facilities: FacilityItem[];
  occasions: OccasionItem[];
  gallery: GalleryItem[];
  videos: VideoItem[];
  testimonials: TestimonialItem[];
  availability: AvailabilitySlot[];
  bookedSlots: BookedSlot[];
  isInitialized: boolean;
}

function mergeSiteConfig(data: Partial<SiteConfig> | undefined): SiteConfig {
  if (!data) return DEFAULT_SITE_CONFIG;
  return {
    ...DEFAULT_SITE_CONFIG,
    ...data,
    socialLinks: {
      ...DEFAULT_SITE_CONFIG.socialLinks,
      ...(data.socialLinks || {}),
    },
    theme: {
      ...DEFAULT_SITE_CONFIG.theme,
      ...(data.theme || {}),
    },
    sectionVisibility: {
      ...DEFAULT_SITE_CONFIG.sectionVisibility,
      ...(data.sectionVisibility || {}),
    },
    whyChooseItems:
      Array.isArray(data.whyChooseItems) && data.whyChooseItems.length > 0
        ? data.whyChooseItems
        : DEFAULT_SITE_CONFIG.whyChooseItems,
  };
}

export async function fetchPublicVenueData(): Promise<PublicVenueData> {
  try {
    const [
      configSnap,
      facilitiesSnap,
      occasionsSnap,
      gallerySnap,
      videosSnap,
      testimonialsSnap,
      availabilitySnap,
      bookedSlotsSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'site_config', 'main')).catch(() => null),
      getDocs(query(collection(db, 'facilities'), where('confirmed', '==', true), limit(50))).catch(() => null),
      getDocs(query(collection(db, 'occasions'), where('enabled', '==', true), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'gallery'), where('published', '==', true), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'videos'), where('published', '==', true), limit(50))).catch(() => null),
      getDocs(query(collection(db, 'testimonials'), where('published', '==', true), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'availability'), limit(200))).catch(() => null),
      getDocs(query(collection(db, 'booked_slots'), limit(300))).catch(() => null),
    ]);

    const isInitialized = Boolean(configSnap && configSnap.exists());

    const config = isInitialized
      ? mergeSiteConfig(configSnap!.data() as Partial<SiteConfig>)
      : DEFAULT_SITE_CONFIG;

    const facilities = facilitiesSnap
      ? facilitiesSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FacilityItem, 'id'>) }))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
      : [];

    const occasionsRaw = occasionsSnap
      ? occasionsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionItem, 'id'>) }))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
      : [];

    const galleryRaw = gallerySnap
      ? gallerySnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) }))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
      : [];

    const videosRaw = videosSnap
      ? videosSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<VideoItem, 'id'>) }))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
      : DEFAULT_VIDEOS;

    const testimonials = testimonialsSnap
      ? testimonialsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TestimonialItem, 'id'>) }))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
      : [];

    const availability = availabilitySnap
      ? availabilitySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AvailabilitySlot, 'id'>) }))
      : [];

    const bookedSlots = bookedSlotsSnap
      ? bookedSlotsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookedSlot, 'id'>) }))
      : [];

    return {
      config,
      facilities,
      occasions: isInitialized ? occasionsRaw : DEFAULT_OCCASIONS,
      gallery: isInitialized ? galleryRaw : DEFAULT_GALLERY,
      videos: videosRaw,
      testimonials,
      availability,
      bookedSlots,
      isInitialized,
    };
  } catch (err) {
    console.warn('Public venue fetch fell back to defaults:', err);
    return {
      config: DEFAULT_SITE_CONFIG,
      facilities: [],
      occasions: DEFAULT_OCCASIONS,
      gallery: DEFAULT_GALLERY,
      videos: DEFAULT_VIDEOS,
      testimonials: [],
      availability: [],
      bookedSlots: [],
      isInitialized: false,
    };
  }
}

export async function submitBookingEnquiry(input: {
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
}): Promise<void> {
  const path = 'bookings';
  const docId = input.enquiryId;
  const payload: Record<string, unknown> = {
    enquiryId: input.enquiryId.trim(),
    customerName: input.customerName.trim().slice(0, 120),
    mobile: input.mobile.trim().slice(0, 18),
    whatsapp: input.whatsapp.trim().slice(0, 18),
    eventType: input.eventType.trim().slice(0, 80),
    eventDate: input.eventDate.trim(),
    session: input.session,
    expectedGuests: Math.max(1, Math.min(10000, Math.round(input.expectedGuests))),
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.email && input.email.trim()) {
    payload.email = input.email.trim().slice(0, 160);
  }
  if (input.requirements && input.requirements.trim()) {
    payload.requirements = input.requirements.trim().slice(0, 1500);
  }

  try {
    await setDoc(doc(db, path, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${docId}`);
  }
}

// ---- Admin Operations ----

export async function initializeDefaultContent(): Promise<void> {
  const batch = writeBatch(db);

  batch.set(doc(db, 'site_config', 'main'), {
    ...DEFAULT_SITE_CONFIG,
    updatedAt: serverTimestamp(),
  });

  for (const fac of DEFAULT_FACILITIES) {
    batch.set(doc(db, 'facilities', fac.id), {
      name: fac.name,
      description: fac.description,
      value: fac.value,
      icon: fac.icon,
      confirmed: fac.confirmed,
      order: fac.order,
      updatedAt: serverTimestamp(),
    });
  }

  for (const occ of DEFAULT_OCCASIONS) {
    batch.set(doc(db, 'occasions', occ.id), {
      title: occ.title,
      description: occ.description,
      imageUrl: occ.imageUrl,
      enabled: occ.enabled,
      order: occ.order,
      updatedAt: serverTimestamp(),
    });
  }

  for (const item of DEFAULT_GALLERY) {
    batch.set(doc(db, 'gallery', item.id), {
      title: item.title,
      description: item.description,
      category: item.category,
      imageUrl: item.imageUrl,
      altText: item.altText,
      order: item.order,
      published: item.published,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_config/main');
  }
}

export async function saveSiteConfig(config: SiteConfig): Promise<void> {
  const path = 'site_config/main';
  try {
    await setDoc(doc(db, 'site_config', 'main'), {
      brandName: config.brandName.trim().slice(0, 100),
      seoTitle: (config.seoTitle || '').trim().slice(0, 120),
      seoDescription: (config.seoDescription || '').trim().slice(0, 300),
      heroHeading: config.heroHeading.trim().slice(0, 160),
      heroSubheading: (config.heroSubheading || '').trim().slice(0, 300),
      heroImageUrl: (config.heroImageUrl || '').trim().slice(0, 1000),
      heroVideoUrl: (config.heroVideoUrl || '').trim().slice(0, 1000),
      logoUrl: (config.logoUrl || '').trim().slice(0, 1000),
      aboutTitle: (config.aboutTitle || '').trim().slice(0, 160),
      aboutDescription: (config.aboutDescription || '').trim().slice(0, 3000),
      aboutSecondary: (config.aboutSecondary || '').trim().slice(0, 2000),
      aboutImageUrl: (config.aboutImageUrl || '').trim().slice(0, 1000),
      whyChooseTitle: (config.whyChooseTitle || '').trim().slice(0, 160),
      whyChooseItems: (config.whyChooseItems || []).slice(0, 8),
      phone: config.phone.trim().slice(0, 20),
      whatsapp: config.whatsapp.trim().slice(0, 20),
      whatsappMessage: (config.whatsappMessage || '').trim().slice(0, 400),
      email: (config.email || '').trim().slice(0, 160),
      address: (config.address || '').trim().slice(0, 400),
      timings: (config.timings || '').trim().slice(0, 200),
      mapsUrl: (config.mapsUrl || '').trim().slice(0, 1000),
      mapsEmbedUrl: (config.mapsEmbedUrl || '').trim().slice(0, 1000),
      footerText: (config.footerText || '').trim().slice(0, 400),
      socialLinks: config.socialLinks || {},
      theme: config.theme || DEFAULT_SITE_CONFIG.theme,
      sectionVisibility: config.sectionVisibility || DEFAULT_SITE_CONFIG.sectionVisibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface AdminAllData {
  config: SiteConfig;
  isInitialized: boolean;
  facilities: FacilityItem[];
  occasions: OccasionItem[];
  gallery: GalleryItem[];
  videos: VideoItem[];
  testimonials: TestimonialItem[];
  availability: AvailabilitySlot[];
  bookedSlots: BookedSlot[];
  bookings: BookingEnquiry[];
}

export async function fetchAdminAllData(): Promise<AdminAllData> {
  try {
    const [
      configSnap,
      facilitiesSnap,
      occasionsSnap,
      gallerySnap,
      videosSnap,
      testimonialsSnap,
      availabilitySnap,
      bookedSlotsSnap,
      bookingsSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'site_config', 'main')),
      getDocs(query(collection(db, 'facilities'), limit(100))),
      getDocs(query(collection(db, 'occasions'), limit(50))),
      getDocs(query(collection(db, 'gallery'), limit(200))),
      getDocs(query(collection(db, 'videos'), limit(100))),
      getDocs(query(collection(db, 'testimonials'), limit(100))),
      getDocs(query(collection(db, 'availability'), limit(300))),
      getDocs(query(collection(db, 'booked_slots'), limit(400))),
      getDocs(query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(300))),
    ]);

    const isInitialized = configSnap.exists();
    return {
      config: isInitialized ? mergeSiteConfig(configSnap.data() as Partial<SiteConfig>) : DEFAULT_SITE_CONFIG,
      isInitialized,
      facilities: facilitiesSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<FacilityItem, 'id'>) }))
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
      occasions: occasionsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<OccasionItem, 'id'>) }))
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
      gallery: gallerySnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) }))
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
      videos: videosSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<VideoItem, 'id'>) }))
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
      testimonials: testimonialsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TestimonialItem, 'id'>) }))
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
      availability: availabilitySnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AvailabilitySlot, 'id'>) }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      bookedSlots: bookedSlotsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BookedSlot, 'id'>),
      })),
      bookings: bookingsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BookingEnquiry, 'id'>),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function saveFacility(item: FacilityItem): Promise<void> {
  const path = `facilities/${item.id}`;
  try {
    await setDoc(doc(db, 'facilities', item.id), {
      name: item.name.trim().slice(0, 100),
      description: (item.description || '').trim().slice(0, 500),
      value: (item.value || '').trim().slice(0, 160),
      icon: (item.icon || 'Sparkles').trim().slice(0, 50),
      confirmed: Boolean(item.confirmed),
      order: Number(item.order || 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFacility(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'facilities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `facilities/${id}`);
  }
}

export async function saveOccasion(item: OccasionItem): Promise<void> {
  const path = `occasions/${item.id}`;
  try {
    await setDoc(doc(db, 'occasions', item.id), {
      title: item.title.trim().slice(0, 100),
      description: (item.description || '').trim().slice(0, 500),
      imageUrl: (item.imageUrl || '').trim().slice(0, 1000),
      enabled: Boolean(item.enabled),
      order: Number(item.order || 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteOccasion(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'occasions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `occasions/${id}`);
  }
}

export async function createGalleryItem(item: Omit<GalleryItem, 'id' | 'createdAt'>): Promise<string> {
  const id = `gal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `gallery/${id}`;
  try {
    await setDoc(doc(db, 'gallery', id), {
      title: item.title.trim().slice(0, 120),
      description: (item.description || '').trim().slice(0, 400),
      category: item.category,
      imageUrl: item.imageUrl.trim().slice(0, 1000),
      altText: (item.altText || item.title).trim().slice(0, 200),
      order: Number(item.order || 0),
      published: Boolean(item.published),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGalleryItem(item: GalleryItem): Promise<void> {
  const path = `gallery/${item.id}`;
  try {
    await updateDoc(doc(db, 'gallery', item.id), {
      title: item.title.trim().slice(0, 120),
      description: (item.description || '').trim().slice(0, 400),
      category: item.category,
      imageUrl: item.imageUrl.trim().slice(0, 1000),
      altText: (item.altText || item.title).trim().slice(0, 200),
      order: Number(item.order || 0),
      published: Boolean(item.published),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'gallery', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gallery/${id}`);
  }
}

export async function createVideoItem(item: Omit<VideoItem, 'id' | 'createdAt'>): Promise<string> {
  const id = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `videos/${id}`;
  try {
    await setDoc(doc(db, 'videos', id), {
      title: item.title.trim().slice(0, 120),
      description: (item.description || '').trim().slice(0, 400),
      videoType: item.videoType,
      videoUrl: item.videoUrl.trim().slice(0, 1000),
      thumbnailUrl: (item.thumbnailUrl || '').trim().slice(0, 1000),
      order: Number(item.order || 0),
      published: Boolean(item.published),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVideoItem(item: VideoItem): Promise<void> {
  const path = `videos/${item.id}`;
  try {
    await updateDoc(doc(db, 'videos', item.id), {
      title: item.title.trim().slice(0, 120),
      description: (item.description || '').trim().slice(0, 400),
      videoType: item.videoType,
      videoUrl: item.videoUrl.trim().slice(0, 1000),
      thumbnailUrl: (item.thumbnailUrl || '').trim().slice(0, 1000),
      order: Number(item.order || 0),
      published: Boolean(item.published),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'videos', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `videos/${id}`);
  }
}

export async function createTestimonial(item: Omit<TestimonialItem, 'id' | 'createdAt'>): Promise<string> {
  const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'testimonials', id), {
      clientName: item.clientName.trim().slice(0, 100),
      eventType: (item.eventType || '').trim().slice(0, 80),
      eventDate: (item.eventDate || '').trim().slice(0, 40),
      quote: item.quote.trim().slice(0, 800),
      published: Boolean(item.published),
      order: Number(item.order || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `testimonials/${id}`);
  }
}

export async function updateTestimonial(item: TestimonialItem): Promise<void> {
  try {
    await updateDoc(doc(db, 'testimonials', item.id), {
      clientName: item.clientName.trim().slice(0, 100),
      eventType: (item.eventType || '').trim().slice(0, 80),
      eventDate: (item.eventDate || '').trim().slice(0, 40),
      quote: item.quote.trim().slice(0, 800),
      published: Boolean(item.published),
      order: Number(item.order || 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `testimonials/${item.id}`);
  }
}

export async function deleteTestimonial(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'testimonials', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `testimonials/${id}`);
  }
}

export async function saveAvailabilitySlot(slot: Omit<AvailabilitySlot, 'id'>): Promise<string> {
  const id = makeSlotDocId(slot.date, slot.session);
  try {
    await setDoc(doc(db, 'availability', id), {
      date: slot.date,
      session: slot.session,
      status: slot.status,
      note: (slot.note || '').trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `availability/${id}`);
  }
}

export async function deleteAvailabilitySlot(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'availability', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `availability/${id}`);
  }
}

export async function updateBookingStatusAndNotes(
  booking: BookingEnquiry,
  nextStatus: BookingStatus,
  adminNotes: string,
  currentBookedSlots: BookedSlot[],
): Promise<void> {
  const slotId = makeSlotDocId(booking.eventDate, booking.session);

  if (nextStatus === 'confirmed') {
    const conflict = hasSessionConflict(
      currentBookedSlots,
      booking.eventDate,
      booking.session,
      booking.enquiryId,
    );
    if (conflict) {
      throw new Error(
        `Conflict detected: ${booking.eventDate} (${booking.session}) already has a confirmed booking.`,
      );
    }
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'bookings', booking.id), {
    status: nextStatus,
    adminNotes: adminNotes.trim().slice(0, 1500),
    updatedAt: serverTimestamp(),
  });

  if (nextStatus === 'confirmed') {
    batch.set(doc(db, 'booked_slots', slotId), {
      date: booking.eventDate,
      session: booking.session,
      bookingRef: booking.enquiryId,
      status: 'confirmed',
      updatedAt: serverTimestamp(),
    });
  } else if (booking.status === 'confirmed') {
    const matchingLock = currentBookedSlots.find(
      (s) => s.id === slotId && s.bookingRef === booking.enquiryId,
    );
    if (matchingLock) {
      batch.delete(doc(db, 'booked_slots', slotId));
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function deleteBookingEnquiry(
  booking: BookingEnquiry,
  currentBookedSlots: BookedSlot[],
): Promise<void> {
  const slotId = makeSlotDocId(booking.eventDate, booking.session);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'bookings', booking.id));

  if (booking.status === 'confirmed') {
    const matchingLock = currentBookedSlots.find(
      (s) => s.id === slotId && s.bookingRef === booking.enquiryId,
    );
    if (matchingLock) {
      batch.delete(doc(db, 'booked_slots', slotId));
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bookings/${booking.id}`);
  }
}

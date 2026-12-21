import type { BookedSlot, BookingEnquiry, SessionType } from '../types';

export function isSafeMediaUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/watch')) {
        const v = parsed.searchParams.get('v') || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
      }
      if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/')[2] || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function getYouTubeThumbnail(url: string): string {
  const id = extractYouTubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : '';
}

export function getSessionKey(session: SessionType): string {
  return session.toLowerCase().replace(/\s+/g, '_');
}

export function makeSlotDocId(date: string, session: SessionType): string {
  return `${date}_${getSessionKey(session)}`;
}

export function hasSessionConflict(
  existingSlots: BookedSlot[],
  date: string,
  session: SessionType,
  ignoreBookingRef?: string,
): boolean {
  return existingSlots.some((slot) => {
    if (slot.date !== date) return false;
    if (ignoreBookingRef && slot.bookingRef === ignoreBookingRef) return false;
    if (slot.status !== 'confirmed') return false;
    if (slot.session === 'Full Day' || session === 'Full Day') return true;
    return slot.session === session;
  });
}

export function generateEnquiryId(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `KVS-${year}-${suffix}`;
}

export function formatPhoneDigits(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

export function buildWhatsAppLink(whatsappNumber: string, message: string): string {
  const digits = formatPhoneDigits(whatsappNumber);
  const fullNumber = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}

export function buildTelLink(phone: string): string {
  const digits = formatPhoneDigits(phone);
  const normalized = digits.length === 10 ? `+91${digits}` : `+${digits}`;
  return `tel:${normalized}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return '—';
  try {
    if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
      return (value as { toDate: () => Date }).toDate().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    if (typeof value === 'string' || typeof value === 'number') {
      const d = new Date(value);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    }
  } catch {
    return '—';
  }
  return '—';
}

export function exportBookingsToCsv(bookings: BookingEnquiry[]): void {
  const headers = [
    'Enquiry ID',
    'Customer Name',
    'Mobile',
    'WhatsApp',
    'Email',
    'Event Type',
    'Event Date',
    'Session',
    'Expected Guests',
    'Status',
    'Requirements',
    'Admin Notes',
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = bookings.map((b) =>
    [
      b.enquiryId,
      b.customerName,
      b.mobile,
      b.whatsapp,
      b.email || '',
      b.eventType,
      b.eventDate,
      b.session,
      b.expectedGuests,
      b.status,
      b.requirements || '',
      b.adminNotes || '',
    ]
      .map(escapeCsv)
      .join(','),
  );

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kvs-bookings-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

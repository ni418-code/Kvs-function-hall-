import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  MessageCircle,
  Phone,
  Users,
} from 'lucide-react';
import {
  SESSION_OPTIONS,
  type AvailabilitySlot,
  type BookedSlot,
  type OccasionItem,
  type SessionType,
  type SiteConfig,
} from '../../types';
import {
  buildTelLink,
  buildWhatsAppLink,
  generateEnquiryId,
  hasSessionConflict,
} from '../../lib/utils';
import { submitBookingEnquiry } from '../../lib/firestoreService';

interface BookingSectionProps {
  config: SiteConfig;
  occasions: OccasionItem[];
  availability: AvailabilitySlot[];
  bookedSlots: BookedSlot[];
}

export const BookingSection: React.FC<BookingSectionProps> = ({
  config,
  occasions,
  availability,
  bookedSlots,
}) => {
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const eventTypes = useMemo(
    () =>
      occasions.length > 0
        ? occasions.map((o) => o.title)
        : [
            'Wedding Function',
            'Reception',
            'Engagement Ceremony',
            'Birthday Celebration',
            'Family Function',
            'Corporate Event',
            'Other Special Occasion',
          ],
    [occasions],
  );

  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [eventType, setEventType] = useState(eventTypes[0] || 'Wedding Function');
  const [eventDate, setEventDate] = useState('');
  const [session, setSession] = useState<SessionType>('Evening');
  const [expectedGuests, setExpectedGuests] = useState('');
  const [requirements, setRequirements] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedEnquiry, setSubmittedEnquiry] = useState<{
    enquiryId: string;
    customerName: string;
    eventType: string;
    eventDate: string;
    session: SessionType;
    expectedGuests: number;
  } | null>(null);

  const configuredAvailableDates = useMemo(() => {
    const map = new Map<string, SessionType[]>();
    for (const slot of availability) {
      if (slot.status !== 'available' || slot.date < todayStr) continue;
      if (hasSessionConflict(bookedSlots, slot.date, slot.session)) continue;
      const list = map.get(slot.date) || [];
      if (!list.includes(slot.session)) list.push(slot.session);
      map.set(slot.date, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 8);
  }, [availability, bookedSlots, todayStr]);

  const selectedSessionStatus = useMemo(() => {
    if (!eventDate) return null;
    if (hasSessionConflict(bookedSlots, eventDate, session)) {
      return {
        type: 'booked' as const,
        label: 'This date and session is already confirmed for another event.',
      };
    }
    const adminRule = availability.find((s) => s.date === eventDate && s.session === session);
    if (adminRule?.status === 'blocked') {
      return {
        type: 'blocked' as const,
        label: adminRule.note || 'This session is currently unavailable for enquiries.',
      };
    }
    if (adminRule?.status === 'available') {
      return {
        type: 'available' as const,
        label: 'Marked available by management. Final confirmation follows enquiry review.',
      };
    }
    return {
      type: 'unconfirmed' as const,
      label: 'Submit an enquiry and our team will confirm availability for this session.',
    };
  }, [eventDate, session, availability, bookedSlots]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = customerName.trim();
    const cleanMobile = mobile.trim();
    const cleanWhatsapp = (whatsapp.trim() || cleanMobile).trim();
    const guestCount = Number(expectedGuests);

    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[+0-9\s-]{7,18}$/.test(cleanMobile)) {
      setError('Please enter a valid mobile number.');
      return;
    }
    if (!/^[+0-9\s-]{7,18}$/.test(cleanWhatsapp)) {
      setError('Please enter a valid WhatsApp number.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (!eventDate || eventDate < todayStr) {
      setError('Please select a valid upcoming event date.');
      return;
    }
    if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > 10000) {
      setError('Please enter the expected number of guests.');
      return;
    }
    if (selectedSessionStatus?.type === 'booked' || selectedSessionStatus?.type === 'blocked') {
      setError('Please choose another available date or session.');
      return;
    }

    const enquiryId = generateEnquiryId();
    setSubmitting(true);
    try {
      await submitBookingEnquiry({
        enquiryId,
        customerName: cleanName,
        mobile: cleanMobile,
        whatsapp: cleanWhatsapp,
        email: email.trim() || undefined,
        eventType,
        eventDate,
        session,
        expectedGuests: guestCount,
        requirements: requirements.trim() || undefined,
      });

      setSubmittedEnquiry({
        enquiryId,
        customerName: cleanName,
        eventType,
        eventDate,
        session,
        expectedGuests: guestCount,
      });

      setCustomerName('');
      setMobile('');
      setWhatsapp('');
      setEmail('');
      setEventDate('');
      setExpectedGuests('');
      setRequirements('');
    } catch {
      setError(
        'Could not submit your enquiry right now. Please try again or contact us directly by phone or WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="booking" className="py-20 md:py-28 bg-[#2E0B10] text-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Context Column */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-[#E5C57B] mb-3">
                Hall Booking Enquiry
              </p>
              <h2
                className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-[#FAF7F2]"
                style={{ textWrap: 'balance' }}
              >
                Reserve Your Celebration Date
              </h2>
              <p className="text-sm sm:text-base text-[#E8DFD1]/80 mt-4 leading-relaxed">
                Submit your event details below to send a booking enquiry directly to KVS Function Hall management. Enquiries are reviewed personally and confirmed only after direct verification.
              </p>
            </div>

            {configuredAvailableDates.length > 0 && (
              <div className="border-t border-[#C9A24B]/25 pt-6">
                <h3 className="text-xs font-semibold tracking-[0.14em] text-[#E5C57B] mb-4">
                  Available Dates Configured by Management
                </h3>
                <div className="space-y-2.5">
                  {configuredAvailableDates.map(([date, sessions]) => (
                    <div
                      key={date}
                      className="flex items-center justify-between gap-4 py-2 border-b border-white/10 text-sm"
                    >
                      <span className="font-mono-tabular text-[#FAF7F2]">{date}</span>
                      <div className="flex flex-wrap gap-2 justify-end">
                        {sessions.map((s) => (
                          <button
                            key={`${date}_${s}`}
                            type="button"
                            onClick={() => {
                              setEventDate(date);
                              setSession(s);
                              setSubmittedEnquiry(null);
                            }}
                            className="px-2.5 py-1 text-xs border border-[#C9A24B]/50 text-[#F3E5C8] hover:bg-[#C9A24B] hover:text-[#1F0B0D] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-[#C9A24B]/25 pt-6 space-y-3">
              <p className="text-sm text-[#E8DFD1]/85">
                Prefer to speak with our management team directly?
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={buildTelLink(config.phone)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[#C9A24B]/60 text-[#F3E5C8] hover:bg-[#C9A24B]/15 transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  Call {config.phone}
                </a>
                <a
                  href={buildWhatsAppLink(
                    config.whatsapp,
                    config.whatsappMessage ||
                      'Hello KVS Function Hall, I would like to know more about hall booking.',
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#1C6B43] text-white hover:bg-[#155434] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Enquiry
                </a>
              </div>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7 bg-[#FAF7F2] text-[#2A1416] p-6 sm:p-8 md:p-10 border border-[#C9A24B]/40">
            {submittedEnquiry ? (
              <div className="py-6 space-y-6 animate-kvs-up">
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="w-8 h-8 text-[#1C6B43] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium tracking-[0.14em] text-[#8E6A2C] mb-1">
                      Pending Confirmation
                    </p>
                    <h3 className="font-display text-3xl font-semibold text-[#380D12]">
                      Booking Enquiry Submitted
                    </h3>
                    <p className="text-sm text-[#6B5650] mt-2 leading-relaxed">
                      Thank you, {submittedEnquiry.customerName}. Your request has been saved and sent to our management dashboard. Please note that bookings are confirmed only after our team verifies your date and contacts you directly.
                    </p>
                  </div>
                </div>

                <div className="bg-[#F4ECE0] border border-[#DFD1BC] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-xs text-[#7D665C] block">Enquiry ID</span>
                    <span className="font-mono-tabular font-semibold text-[#380D12]">
                      {submittedEnquiry.enquiryId}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[#7D665C] block">Event Type</span>
                    <span className="font-medium text-[#380D12]">
                      {submittedEnquiry.eventType}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[#7D665C] block">Event Date</span>
                    <span className="font-mono-tabular font-medium text-[#380D12]">
                      {submittedEnquiry.eventDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-[#7D665C] block">Session & Guests</span>
                    <span className="font-medium text-[#380D12] font-mono-tabular">
                      {submittedEnquiry.session} · {submittedEnquiry.expectedGuests} guests
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <a
                    href={buildWhatsAppLink(
                      config.whatsapp,
                      `Hello KVS Function Hall, I just submitted booking enquiry ${submittedEnquiry.enquiryId} for ${submittedEnquiry.eventType} on ${submittedEnquiry.eventDate} (${submittedEnquiry.session}) for ${submittedEnquiry.expectedGuests} guests. Please share availability and details.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-[#1C6B43] text-white hover:bg-[#155434] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Send on WhatsApp
                  </a>
                  <a
                    href={buildTelLink(config.phone)}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-[#4A1219] text-[#FAF7F2] hover:bg-[#380D12] transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                    Call Venue
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmittedEnquiry(null)}
                    className="px-5 py-3 text-sm font-medium text-[#4A1219] border border-[#D4C4AA] hover:bg-[#F1E6D4] transition-colors cursor-pointer"
                  >
                    Submit Another Enquiry
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="bk-name"
                      className="block text-xs font-medium text-[#4A1219] mb-1.5"
                    >
                      Customer Name *
                    </label>
                    <input
                      id="bk-name"
                      type="text"
                      required
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] focus:outline-none focus:border-[#B88A3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="bk-mobile"
                      className="block text-xs font-medium text-[#4A1219] mb-1.5"
                    >
                      Mobile Number *
                    </label>
                    <input
                      id="bk-mobile"
                      type="tel"
                      required
                      maxLength={18}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] font-mono-tabular focus:outline-none focus:border-[#B88A3B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="bk-whatsapp"
                        className="text-xs font-medium text-[#4A1219]"
                      >
                        WhatsApp Number *
                      </label>
                      {mobile && (
                        <button
                          type="button"
                          onClick={() => setWhatsapp(mobile)}
                          className="text-xs text-[#8E6A2C] hover:underline cursor-pointer"
                        >
                          Same as mobile
                        </button>
                      )}
                    </div>
                    <input
                      id="bk-whatsapp"
                      type="tel"
                      required
                      maxLength={18}
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="WhatsApp contact number"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] font-mono-tabular focus:outline-none focus:border-[#B88A3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="bk-email"
                      className="block text-xs font-medium text-[#4A1219] mb-1.5"
                    >
                      Email Address (Optional)
                    </label>
                    <input
                      id="bk-email"
                      type="email"
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] focus:outline-none focus:border-[#B88A3B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="bk-type"
                      className="block text-xs font-medium text-[#4A1219] mb-1.5"
                    >
                      Event Type *
                    </label>
                    <select
                      id="bk-type"
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] focus:outline-none focus:border-[#B88A3B]"
                    >
                      {eventTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="bk-guests"
                      className="block text-xs font-medium text-[#4A1219] mb-1.5"
                    >
                      Expected Number of Guests *
                    </label>
                    <div className="relative">
                      <input
                        id="bk-guests"
                        type="number"
                        min={1}
                        max={10000}
                        required
                        value={expectedGuests}
                        onChange={(e) => setExpectedGuests(e.target.value)}
                        placeholder="e.g. 400"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] font-mono-tabular focus:outline-none focus:border-[#B88A3B]"
                      />
                      <Users className="w-4 h-4 text-[#8E6A2C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="bk-date"
                      className="block text-xs font-medium text-[#4A1219] mb-1.5"
                    >
                      Event Date *
                    </label>
                    <div className="relative">
                      <input
                        id="bk-date"
                        type="date"
                        min={todayStr}
                        required
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] font-mono-tabular focus:outline-none focus:border-[#B88A3B]"
                      />
                      <CalendarDays className="w-4 h-4 text-[#8E6A2C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-[#4A1219] mb-1.5">
                      Preferred Time / Session *
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 bg-[#EFE6D8] p-1">
                      {SESSION_OPTIONS.map((opt) => {
                        const conflict = eventDate
                          ? hasSessionConflict(bookedSlots, eventDate, opt)
                          : false;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setSession(opt)}
                            className={`py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              session === opt
                                ? conflict
                                  ? 'bg-[#8F2424] text-white'
                                  : 'bg-[#4A1219] text-[#FAF7F2]'
                                : conflict
                                ? 'text-[#8F2424]/70 line-through'
                                : 'text-[#4A1219] hover:bg-white/60'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {selectedSessionStatus && (
                  <div
                    className={`flex items-start gap-2.5 px-3.5 py-2.5 text-xs border ${
                      selectedSessionStatus.type === 'booked' ||
                      selectedSessionStatus.type === 'blocked'
                        ? 'bg-[#FDF2F2] border-[#E7BABA] text-[#8F2424]'
                        : selectedSessionStatus.type === 'available'
                        ? 'bg-[#F1F8F4] border-[#BCDAC8] text-[#1C6B43]'
                        : 'bg-[#F7EFE2] border-[#E5D5BC] text-[#6B5650]'
                    }`}
                  >
                    {selectedSessionStatus.type === 'booked' ||
                    selectedSessionStatus.type === 'blocked' ? (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{selectedSessionStatus.label}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="bk-req"
                    className="block text-xs font-medium text-[#4A1219] mb-1.5"
                  >
                    Additional Requirements
                  </label>
                  <textarea
                    id="bk-req"
                    rows={3}
                    maxLength={1500}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                    placeholder="Decoration preferences, stage needs, dining requests, or questions..."
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB6] text-sm text-[#2A1416] focus:outline-none focus:border-[#B88A3B] resize-y"
                  />
                </div>

                {error && (
                  <div className="flex items-start gap-2 px-3.5 py-2.5 bg-[#FDF2F2] border border-[#E7BABA] text-[#8F2424] text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    selectedSessionStatus?.type === 'booked' ||
                    selectedSessionStatus?.type === 'blocked'
                  }
                  className="w-full py-3.5 text-sm font-semibold rounded-sm gold-button disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? 'Submitting Enquiry…' : 'Submit Booking Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

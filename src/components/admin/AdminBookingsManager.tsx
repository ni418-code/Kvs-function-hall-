import React, { useMemo, useState } from 'react';
import {
  Download,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  SESSION_OPTIONS,
  type AvailabilitySlot,
  type BookedSlot,
  type BookingEnquiry,
  type BookingStatus,
  type SessionType,
} from '../../types';
import {
  deleteAvailabilitySlot,
  deleteBookingEnquiry,
  saveAvailabilitySlot,
  updateBookingStatusAndNotes,
} from '../../lib/firestoreService';
import {
  buildTelLink,
  buildWhatsAppLink,
  exportBookingsToCsv,
  formatTimestamp,
} from '../../lib/utils';

interface AdminBookingsManagerProps {
  bookings: BookingEnquiry[];
  bookedSlots: BookedSlot[];
  availability: AvailabilitySlot[];
  firestoreReady: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const STATUS_STYLE: Record<BookingStatus, string> = {
  pending: 'text-[#F5C563]',
  confirmed: 'text-[#5ED393]',
  rejected: 'text-[#F88A8A]',
  cancelled: 'text-[#9DA3B0]',
};

export const AdminBookingsManager: React.FC<AdminBookingsManagerProps> = ({
  bookings,
  bookedSlots,
  availability,
  firestoreReady,
  onRefresh,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [selected, setSelected] = useState<BookingEnquiry | null>(null);
  const [draftStatus, setDraftStatus] = useState<BookingStatus>('pending');
  const [draftNotes, setDraftNotes] = useState('');
  const [busy, setBusy] = useState(false);

  // Availability form
  const [slotDate, setSlotDate] = useState('');
  const [slotSession, setSlotSession] = useState<SessionType>('Evening');
  const [slotStatus, setSlotStatus] = useState<'available' | 'blocked'>('available');
  const [slotNote, setSlotNote] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (dateFilter && b.eventDate !== dateFilter) return false;
      if (!q) return true;
      return (
        b.enquiryId.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.mobile.toLowerCase().includes(q) ||
        b.eventType.toLowerCase().includes(q)
      );
    });
  }, [bookings, search, statusFilter, dateFilter]);

  const openBooking = (booking: BookingEnquiry) => {
    setSelected(booking);
    setDraftStatus(booking.status);
    setDraftNotes(booking.adminNotes || '');
  };

  const handleSaveBooking = async () => {
    if (!selected) return;
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to update bookings.', true);
      return;
    }
    setBusy(true);
    try {
      await updateBookingStatusAndNotes(selected, draftStatus, draftNotes, bookedSlots);
      onToast(`Enquiry ${selected.enquiryId} updated to ${draftStatus}.`);
      setSelected(null);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update booking.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBooking = async (booking: BookingEnquiry) => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to delete bookings.', true);
      return;
    }
    setBusy(true);
    try {
      await deleteBookingEnquiry(booking, bookedSlots);
      if (selected?.id === booking.id) setSelected(null);
      onToast(`Deleted enquiry ${booking.enquiryId}.`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to save availability slots.', true);
      return;
    }
    if (!slotDate) return;
    setBusy(true);
    try {
      await saveAvailabilitySlot({
        date: slotDate,
        session: slotSession,
        status: slotStatus,
        note: slotNote.trim(),
      });
      setSlotNote('');
      onToast(`Configured ${slotDate} (${slotSession}) as ${slotStatus}.`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save availability.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to remove availability slots.', true);
      return;
    }
    try {
      await deleteAvailabilitySlot(slotId);
      onToast('Availability slot removed.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not remove slot.', true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-[#14171F] border border-[#262B38] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <input
              type="text"
              placeholder="Search ID, name, phone, event…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
            />
            <Search className="w-4 h-4 text-[#8E95A5] absolute left-3 top-1/2 -translate-y-1/2" />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | BookingStatus)}
            className="px-3 py-2 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] font-mono-tabular"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="text-xs text-[#E5C57B] hover:underline cursor-pointer"
            >
              Clear date
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => exportBookingsToCsv(filtered)}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#C9A24B]/60 text-[#E5C57B] hover:bg-[#C9A24B]/10 disabled:opacity-40 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Bookings Table */}
      <div className="bg-[#14171F] border border-[#262B38] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#8E95A5]">
            {firestoreReady
              ? 'No booking enquiries match the current filter. Customer enquiries submitted from the live website will appear here automatically.'
              : 'Private customer booking enquiries are protected. Click Connect Google Account above to view and manage customer submissions.'}
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#262B38] text-xs text-[#8E95A5]">
                <th className="py-3.5 px-4 font-medium">Enquiry ID</th>
                <th className="py-3.5 px-4 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Event</th>
                <th className="py-3.5 px-4 font-medium">Event Date</th>
                <th className="py-3.5 px-4 font-medium">Session</th>
                <th className="py-3.5 px-4 font-medium text-right">Guests</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-[#1E222D]">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-4 font-mono-tabular text-xs text-[#E5C57B]">
                    {b.enquiryId}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-[#F1EFEA] font-medium block">{b.customerName}</span>
                    <span className="text-xs text-[#8E95A5] font-mono-tabular">{b.mobile}</span>
                  </td>
                  <td className="py-3.5 px-4 text-[#C7CCD8]">{b.eventType}</td>
                  <td className="py-3.5 px-4 font-mono-tabular text-xs text-[#C7CCD8]">
                    {b.eventDate}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#C7CCD8]">{b.session}</td>
                  <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-[#C7CCD8]">
                    {b.expectedGuests}
                  </td>
                  <td className={`py-3.5 px-4 text-xs font-medium capitalize ${STATUS_STYLE[b.status]}`}>
                    {b.status}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openBooking(b)}
                      className="text-xs font-medium text-[#E5C57B] hover:underline cursor-pointer"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Availability Configuration */}
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <div>
          <h3 className="font-display text-2xl font-semibold text-[#F6EFE2]">
            Date & Session Availability
          </h3>
          <p className="text-xs text-[#8E95A5] mt-1">
            Only dates you configure as available appear in the customer booking availability list. Confirmed bookings automatically lock their date and session.
          </p>
        </div>

        <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="date"
            required
            value={slotDate}
            onChange={(e) => setSlotDate(e.target.value)}
            className="px-3 py-2 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] font-mono-tabular"
          />
          <select
            value={slotSession}
            onChange={(e) => setSlotSession(e.target.value as SessionType)}
            className="px-3 py-2 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          >
            {SESSION_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={slotStatus}
            onChange={(e) => setSlotStatus(e.target.value as 'available' | 'blocked')}
            className="px-3 py-2 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          >
            <option value="available">Available</option>
            <option value="blocked">Blocked</option>
          </select>
          <input
            type="text"
            placeholder="Optional note"
            value={slotNote}
            onChange={(e) => setSlotNote(e.target.value)}
            className="px-3 py-2 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold gold-button cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Slot
          </button>
        </form>

        {availability.length > 0 && (
          <div className="divide-y divide-[#1E222D] border-t border-[#262B38] max-h-60 overflow-y-auto">
            {availability.map((slot) => (
              <div key={slot.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono-tabular text-[#F1EFEA]">{slot.date}</span>
                  <span className="text-[#A3A8B5]">{slot.session}</span>
                  <span className={slot.status === 'available' ? 'text-[#5ED393]' : 'text-[#F88A8A]'}>
                    {slot.status === 'available' ? 'Available' : 'Blocked'}
                  </span>
                  {slot.note && <span className="text-[#8E95A5]">· {slot.note}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSlot(slot.id)}
                  aria-label="Remove slot"
                  className="text-[#8E95A5] hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Booking Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#14171F] border border-[#2B3140] max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-xs text-[#E5C57B]">{selected.enquiryId}</p>
                <h3 className="font-display text-2xl font-semibold text-[#F6EFE2] mt-0.5">
                  {selected.customerName}
                </h3>
                <p className="text-xs text-[#8E95A5] mt-0.5">
                  Submitted {formatTimestamp(selected.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-[#8E95A5] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-[#0D0F14] border border-[#262B38] p-4">
              <div>
                <span className="text-[#8E95A5] block">Mobile</span>
                <span className="font-mono-tabular text-[#F1EFEA]">{selected.mobile}</span>
              </div>
              <div>
                <span className="text-[#8E95A5] block">WhatsApp</span>
                <span className="font-mono-tabular text-[#F1EFEA]">{selected.whatsapp}</span>
              </div>
              <div>
                <span className="text-[#8E95A5] block">Event</span>
                <span className="text-[#F1EFEA]">{selected.eventType}</span>
              </div>
              <div>
                <span className="text-[#8E95A5] block">Date & Session</span>
                <span className="font-mono-tabular text-[#F1EFEA]">
                  {selected.eventDate} · {selected.session}
                </span>
              </div>
              <div>
                <span className="text-[#8E95A5] block">Expected Guests</span>
                <span className="font-mono-tabular text-[#F1EFEA]">{selected.expectedGuests}</span>
              </div>
              <div>
                <span className="text-[#8E95A5] block">Email</span>
                <span className="text-[#F1EFEA] break-all">{selected.email || '—'}</span>
              </div>
              {selected.requirements && (
                <div className="col-span-2 pt-2 border-t border-[#262B38]">
                  <span className="text-[#8E95A5] block mb-1">Customer Requirements</span>
                  <p className="text-[#C7CCD8] leading-relaxed">{selected.requirements}</p>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <a
                href={buildTelLink(selected.mobile)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#2B3140] text-[#F1EFEA] hover:border-[#C9A24B]"
              >
                <Phone className="w-3.5 h-3.5" />
                Call Customer
              </a>
              <a
                href={buildWhatsAppLink(
                  selected.whatsapp,
                  `Hello ${selected.customerName}, regarding your KVS Function Hall enquiry ${selected.enquiryId} (${selected.eventType} on ${selected.eventDate}, ${selected.session}).`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-[#1C6B43] text-white hover:bg-[#155434]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Message on WhatsApp
              </a>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#262B38]">
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Booking Status</label>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as BookingStatus)}
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed (locks date & session)</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C7CCD8] mb-1.5">Internal Notes</label>
                <textarea
                  rows={3}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Private notes visible only to admins…"
                  className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => handleDeleteBooking(selected)}
                disabled={busy}
                className="inline-flex items-center gap-1.5 text-xs text-[#F88A8A] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Enquiry
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 text-xs text-[#C7CCD8] border border-[#2B3140] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveBooking}
                  disabled={busy}
                  className="px-5 py-2 text-xs font-semibold gold-button cursor-pointer"
                >
                  {busy ? 'Saving…' : 'Save Update'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

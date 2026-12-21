# KVS Function Hall Security Specification

## Data Invariants
1. Customer booking enquiries in `/bookings/{bookingId}` contain PII (phone, WhatsApp, email, name) and are strictly unreadable and unmodifiable by non-admins.
2. Public booking creation in `/bookings/{bookingId}` must start with `status == 'pending'`, cannot include `adminNotes`, and must use server timestamps (`request.time`).
3. Confirmed booking conflict locks live in `/booked_slots/{slotId}` without any customer PII, preventing two confirmed bookings on the same date and session.
4. Only verified admin email (`sivanag7272@gmail.com` with `email_verified == true`) or UIDs registered in `/admins/{adminUid}` can manage content, media, facilities, availability, or bookings.
5. Unconfirmed facilities (`confirmed == false`), disabled occasions (`enabled == false`), and unpublished media (`published == false`) cannot be listed by non-admin clients.
6. Every document ID passes `isValidId(id)` and every string field enforces `.size()` limits.
7. `/site_config`, `/gallery`, `/videos`, `/facilities`, `/occasions`, `/testimonials`, `/availability`, and `/booked_slots` reject writes from non-admins.

## Dirty Dozen Adversarial Payloads
1. Anonymous `GET /bookings/abc123` (PII read attempt) -> PERMISSION_DENIED
2. Anonymous `LIST /bookings` (scraping attempt) -> PERMISSION_DENIED
3. Public `CREATE /bookings/b1` with `status: "confirmed"` (state bypass) -> PERMISSION_DENIED
4. Public `CREATE /bookings/b2` with shadow field `isAdmin: true` -> PERMISSION_DENIED
5. Public `CREATE /bookings/b3` with client-forged `createdAt` timestamp -> PERMISSION_DENIED
6. Public `CREATE /bookings/b4` with `adminNotes: "Approved"` -> PERMISSION_DENIED
7. Public `UPDATE /bookings/b1` attempting to approve own enquiry -> PERMISSION_DENIED
8. Unverified email spoof `email: "sivanag7272@gmail.com", email_verified: false` reading `/bookings` -> PERMISSION_DENIED
9. Non-admin `CREATE /gallery/g1` injecting arbitrary photo -> PERMISSION_DENIED
10. Non-admin `UPDATE /site_config/main` overwriting phone number -> PERMISSION_DENIED
11. Non-admin `LIST /facilities` attempting to read unconfirmed facility (`confirmed: false`) -> PERMISSION_DENIED
12. Poisoned document ID `CREATE /bookings/../../bad$id` -> PERMISSION_DENIED

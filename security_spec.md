# RentMate Pakistan — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity & Role Integrity (`/users/{userId}`)**:
   - A user document ID `{userId}` MUST strictly equal `request.auth.uid`, and `uid` inside the payload MUST match `{userId}`.
   - Users CANNOT self-assign `role: 'admin'` (only `'renter'` or `'owner'` are permitted) and CANNOT self-verify (`isIdentityVerified` must start `false` on creation and can only be modified by an admin).
   - PII (`email`, `phone`, `cnic`) is strictly isolated in `/users/{userId}` and readable ONLY by the document owner or a verified admin.
2. **Rental Catalog Integrity (`/items/{itemId}`)**:
   - Every item MUST have `ownerId == request.auth.uid` on creation and `ownerId` is immutable afterward.
   - All numeric pricing fields (`dailyPrice`, `weeklyPrice`, `securityDeposit`, `deliveryFee`) must be non-negative and bounded; `rentalConditions` and `features` arrays are strictly bounded (`<= 10` items).
   - Only the listing owner or an admin can update or delete an item.
3. **Booking & Escrow Lifecycle Integrity (`/bookings/{bookingId}`)**:
   - A booking CANNOT exist without a valid `itemId` present in `/items/{itemId}` whose `ownerId` matches `incoming().ownerId`.
   - On creation, `renterId` MUST equal `request.auth.uid`, `depositStatus` MUST be `'Held in Escrow'`, and `status` MUST be `'Pending Approval'` or `'Ready for Pickup'`.
   - Terminal status lock: Once a booking reaches `'Completed'` or `'Cancelled'`, no non-admin updates are allowed (except the renter submitting their review once via `hasReviewed`, `reviewRating`, `reviewText` when `status == 'Completed'` and `existing().hasReviewed != true`).
   - `renterId`, `ownerId`, `itemId`, and `createdAt` are immutable after creation.
4. **Notification Privacy (`/notifications/{notificationId}`)**:
   - Notifications can ONLY be read, created, updated (`isRead` only), or deleted by the target `userId == request.auth.uid` (or an admin).
5. **Temporal Integrity**:
   - Every `createdAt` field on create and `updatedAt` field on create/update MUST strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unverified / Unauthenticated Write**: Creating `/items/item_x` while unauthenticated or with `email_verified == false`.
2. **Self-Assigned Admin Escalation**: Creating `/users/{uid}` with `role: "admin"` or `isIdentityVerified: true`.
3. **Ghost Shadow Field Injection**: Creating `/items/item_x` with an unexpected shadow field `isFeaturedOfficial: true`.
4. **Cross-User PII Scraping**: Calling `getDoc(/users/otherUid)` or `list(/users)` as a non-admin user.
5. **Identity Spoofing on Listing**: Creating `/items/item_x` with `ownerId: "victim-uid"` instead of `request.auth.uid`.
6. **ID Poisoning**: Writing to `/items/` with a 200-character junk ID containing `$` or `/` characters.
7. **Orphaned / Spoofed Booking**: Creating `/bookings/bkg_x` referencing a non-existent `itemId: "fake-item"` or mismatched `ownerId`.
8. **Escrow Bypass on Booking Create**: Creating `/bookings/bkg_x` with `depositStatus: "Refunded"` or `status: "Completed"`.
9. **Terminal State Mutation**: Modifying `status` or `depositStatus` on an already `'Completed'` or `'Cancelled'` booking as a regular user.
10. **Renter Self-Approval**: As a renter, updating `status` from `'Pending Approval'` to `'Ready for Pickup'` or `depositStatus` to `'Refunded'` without owner/lifecycle authorization.
11. **Admin Spoofing (Unverified Email)**: Sending a request with `email: "shazeb8aug@gmail.com"` when `email_verified: false`.
12. **Client Timestamp Manipulation & Array Flooding**: Creating an item with a backdated `createdAt` timestamp or 50 strings in `features`.

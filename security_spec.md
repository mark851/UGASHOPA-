# Security Specification — DORAH FASHIONS Marketplace

## 1. Data Invariants
1. **PII Isolation**: Customer profile (`email`, `phone`) and delivery `addresses` live strictly under `/users/{userId}/profile/{profileId}` and `/users/{userId}/addresses/{addressId}` and are readable/writable only by `request.auth.uid == userId` or verified admin.
2. **Owner-Bound Orders**: An order in `/orders/{orderId}` can only be created when `ownerId == request.auth.uid`, `status == 'placed'`, `createdAt == request.time`, `updatedAt == request.time`, and `items` is a bounded list (`1 <= items.size() <= 25`).
3. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, non-admin users cannot update it. Customers can only cancel a `placed` order; admins can transition statuses cleanly.
4. **Public Reviews Without PII**: Reviews in `/reviews/{reviewId}` store only `authorName`, `rating` (1–5), `title`, `comment`, `productId`, `verifiedPurchase`, and timestamps—no email or phone. Only the verified author or admin can edit/delete.
5. **Path Hardening & Key Allowlists**: Every document ID path variable passes `isValidId()`. Every create uses `keys().hasAll(...) && keys().hasOnly(...)` and every update uses `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Order Create**: `{ ownerId: "anon", status: "placed" }` without auth -> DENIED.
2. **Identity Spoofing on Order**: Authenticated as `userA`, create order with `ownerId: "userB"` -> DENIED.
3. **Status Shortcutting on Create**: Create order with `status: "delivered"` -> DENIED.
4. **Shadow Field Injection on Order**: Include `isPaid: true` or `adminOverride: true` -> DENIED.
5. **Client Timestamp Forgery**: Create order with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time` -> DENIED.
6. **ID Poisoning**: Write to `/orders/invalid$id#1500chars...` -> DENIED by `isValidId()`.
7. **Unbounded Items Array**: Order with `items` length 0 or > 25 or non-map element -> DENIED.
8. **Cross-User Order Read/List**: `userA` attempting `get` or `list` on `userB`'s orders -> DENIED.
9. **Terminal Order Tampering**: Non-admin attempting to update an order whose `status` is `'delivered'` -> DENIED.
10. **PII Blanket Read**: `userA` reading `/users/userB/profile/main` or `/users/userB/addresses/addr1` -> DENIED.
11. **Unverified Email Spoofing**: Request with `email: "makabalasamuel0@gmail.com"` and `email_verified: false` -> DENIED admin privileges.
12. **Review Rating Overflow / Spoof**: Create review with `rating: 99` or `authorId: "otherUser"` -> DENIED.

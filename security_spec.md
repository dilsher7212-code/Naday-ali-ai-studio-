# Security Specification — ALI AI STUDIO

## 1. Data Invariants
1. Every document in `/users/{userId}` and its subcollections belongs exclusively to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. Users can never read, list, write, or delete another user's private shop accounting (`transactions`, `customers`, `entries`), `gallery`, `stories`, `recordings`, `usedFarmans`, `gameScores`, or `promptSets`.
3. Every `create` payload must satisfy strict `hasAll` and `hasOnly` key checks, string `.size()` bounds, numeric range bounds, and `createdAt == request.time`.
4. Every `update` payload must preserve immutable `userId` and `createdAt`, validate via `isValid[Entity](incoming())`, and restrict mutated keys via `affectedKeys().hasOnly(...)`.
5. Every `KhataEntry` under `/users/{userId}/customers/{customerId}/entries/{entryId}` must verify that the parent customer document exists via `exists()` and belongs to `userId`.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1/transactions/t1`
2. Cross-user read of `/users/u2/customers/c1` while authenticated as `u1`
3. Unverified email write to `/users/u1/transactions/t1` (`email_verified: false`)
4. Identity spoofing on create: `/users/u1/transactions/t1` with `userId: "u2"`
5. Shadow field injection on create: `/users/u1/transactions/t1` with extra `isAdmin: true`
6. Oversized document ID poisoning (>128 chars) on `/users/u1/gallery/<150-char-id>`
7. Invalid ID characters (`../bad`) on `/users/u1/customers/bad$id`
8. Negative transaction amount (`amount: -500`) on `/users/u1/transactions/t1`
9. Client-spoofed timestamp (`createdAt: 2020-01-01`) on create
10. Immutable `userId` mutation on update of `/users/u1/customers/c1`
11. Orphaned `KhataEntry` creation under a non-existent `customerId`
12. Value poisoning on `UserProfile` update: setting `openingCash: "unlimited"` or `language: "xx"`

# UripTani Social Intelligence — Firestore Security Specification

## 1. Data Invariants
1. **Owner Isolation & PII Protection**: `/users/{userId}` contains owner email (PII). Reads (`get`) and writes are strictly limited to `request.auth.uid == userId` with `request.auth.token.email_verified == true`. Collection-wide `list` on `/users` is denied.
2. **Master Gate Relational Sync**: All subcollections under `/users/{userId}` (`socialAccounts`, `strategies`, `analystMessages`, `syncLogs`) verify `isOwner(userId)` AND validate `userId == request.auth.uid` on the document payload and `exists(/databases/$(database)/documents/users/$(userId))` on create.
3. **Path Variable Hardening**: Every document ID (`userId`, `accountId`, `strategyId`, `messageId`, `logId`) must match `^[a-zA-Z0-9_-]+$` and `<= 128` characters.
4. **Immutable Ownership & Timestamps**: `uid`/`userId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Bounded Payloads**: All strings have strict `.size()` limits; `items` arrays in `strategies` are bounded to `<= 7`.
6. **Zero-Trust Validation**: Updates use explicit `affectedKeys().hasOnly(...)` allowlists combined with `isValid[Entity](incoming())`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated `get` on `/users/u1`
2. Unverified email (`email_verified: false`) `create` on `/users/u1`
3. Cross-tenant `get` on `/users/u2` by user `u1`
4. Collection `list` scraping on `/users`
5. Identity spoofing: `create` `/users/u1/socialAccounts/acc1` with `userId: "u2"`
6. Shadow field injection: `create` `/users/u1` with extra `isAdmin: true` field
7. Oversized ID poisoning: `create` `/users/u1/strategies/<200-char-id>`
8. Client-forged timestamp: `create` `/users/u1/syncLogs/log1` with past `createdAt` != `request.time`
9. Immutable field mutation: `update` `/users/u1` changing `uid` or `createdAt`
10. Unbounded array attack: `create` `/users/u1/strategies/s1` with 25 items in `items`
11. Type poisoning on update: `update` `/users/u1/socialAccounts/acc1` setting `followers: "999"` (string instead of int)
12. Orphaned subcollection write: `create` `/users/u1/strategies/s1` before `/users/u1` workspace doc exists

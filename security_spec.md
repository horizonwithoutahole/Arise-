# Security Specification & Hardening Audit

## 1. Data Invariants
1. **User Profile Ownership & Zero-PII**: `/users/{userId}` can only be read or written by `request.auth.uid == userId` with verified email. Collection `list` on `/users` is denied.
2. **Subcollection Master Gate**: `/users/{userId}/goals/{goalId}`, `/tasks/{taskId}`, `/rewards/{rewardId}`, and `/evaluations/{evaluationId}` require the parent `/users/{userId}` document to exist via `exists()` / `get()` and enforce `ownerId == userId == request.auth.uid`.
3. **Task Parent Integrity**: Creating a non-recovery task requires `exists(/databases/$(database)/documents/users/$(userId)/goals/$(incoming().goalId))`.
4. **Temporal & Immutable Integrity**: `createdAt == request.time` on create; `createdAt == existing().createdAt`, `uid`/`ownerId`/`id` remain immutable, and `updatedAt == request.time` on update.
5. **Action-Scoped Updates**: All `update` rules use `incoming().diff(existing()).affectedKeys().hasOnly(...)` combined with `isValid[Entity](incoming())`.
6. **Public Share Cards Zero-PII**: `/hunterCards/{cardId}` allows `get` by ID for social card sharing (contains zero PII), forbids `list` scraping, and restricts writes to `ownerId == request.auth.uid`.

## 2. Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing on Profile Create**: Creating `/users/victimUid` as `attackerUid` with `{ uid: "victimUid", ... }`.
2. **Shadow Field Injection on Profile**: Creating `/users/attackerUid` with extra field `isAdmin: true`.
3. **Client Timestamp Forgery**: Creating a Goal with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
4. **Unverified Email Bypass**: Attempting write when `request.auth.token.email_verified == false`.
5. **ID Poisoning**: Creating `/users/uid/goals/bad$id!with*spaces` or a >128 char ID.
6. **Orphaned Task Write**: Creating a non-recovery task whose `goalId` does not exist in `/users/{userId}/goals`.
7. **Immutable Owner Tampering**: Updating a Goal's `ownerId` to another UID.
8. **Negative Currency / XP Injection**: Updating `rewardPoints: -500` or `totalXp: -100`.
9. **Array Flooding**: Writing `unlockedBadgeIds` with >30 entries or non-string element `[123]`.
10. **Blanket User List Scraping**: Querying `collection(db, "users")` (`list` operation).
11. **Public Card List Scraping**: Querying `collection(db, "hunterCards")` (`list` operation).
12. **Public Card Overwrite**: Updating another user's `/hunterCards/{cardId}` document.

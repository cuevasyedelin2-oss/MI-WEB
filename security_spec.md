# Security Specification — Global Top 10 Leaderboard

## 1. Data Invariants
- Collection `/leaderboard/{userId}` stores **strictly public, non-PII** ranking attributes (`displayName`, `rankLevel`, `rankName`, `rankGroup`, `totalQuestionsAnswered`, `totalCorrectAnswers`, `streakDays`, `createdAt`, `updatedAt`). No `email`, `phone`, or private account data may ever be written to `/leaderboard`.
- Document ID `{userId}` must match `^[a-zA-Z0-9_\-]+$` (length `1..128`) and must equal `request.auth.uid` on all writes.
- All writes (`create`, `update`, `delete`) require a signed-in user with `request.auth.token.email_verified == true`.
- `rankLevel` must be an integer `1..50` mathematically consistent with `totalQuestionsAnswered` (`(rankLevel - 1) * 5 <= totalQuestionsAnswered` and either `rankLevel == 50` or `totalQuestionsAnswered < rankLevel * 5`).
- `totalCorrectAnswers` must be an integer `0..totalQuestionsAnswered`.
- `streakDays` must be an integer `1..10000`.
- `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` and `userId` are immutable on update; `updatedAt` must equal `request.time` on update.
- All `update` calls must use `affectedKeys().hasOnly(...)` and re-run `isValidLeaderboardEntry(incoming())`.
- `allow list` enforces `resource.data.rankLevel >= 1 && resource.data.rankLevel <= 50 && resource.data.totalQuestionsAnswered >= 0`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated Create**: Write to `/leaderboard/user1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Write with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: Write to `/leaderboard/victimUid` with `auth.uid == "attackerUid"` -> `PERMISSION_DENIED`.
4. **Mismatched Body UID**: Write to `/leaderboard/attackerUid` with `userId: "victimUid"` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field**: Include `email: "leak@example.com"` or `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Forged Rank Level**: Send `rankLevel: 50` with `totalQuestionsAnswered: 0` -> `PERMISSION_DENIED`.
7. **Impossible Accuracy**: Send `totalQuestionsAnswered: 5` and `totalCorrectAnswers: 10` -> `PERMISSION_DENIED`.
8. **Negative Stats**: Send `totalQuestionsAnswered: -5` or `streakDays: 0` -> `PERMISSION_DENIED`.
9. **Oversized Display Name**: Send `displayName` with 200 characters -> `PERMISSION_DENIED`.
10. **Forged Timestamp**: Send client `createdAt` / `updatedAt` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Immutable Field Overwrite**: Update `createdAt` or `userId` on an existing document -> `PERMISSION_DENIED`.
12. **Path Poisoning**: Target document ID `"bad/id$with!junk"` or >128 chars -> `PERMISSION_DENIED`.

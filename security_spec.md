# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. Every `LabelDay` document under `/users/{userId}/labelDays/{dateKey}` belongs strictly to `userId == request.auth.uid` and requires a verified email (`request.auth.token.email_verified == true`).
2. Every `LabelEntry` document under `/users/{userId}/labelDays/{dateKey}/labels/{labelId}` requires the parent `LabelDay` document to exist (or be atomically created in the same batch via `existsAfter`), matching `ownerId == request.auth.uid` and `dateKey == dateKey`.
3. `ownerId`, `dateKey`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
4. All strings enforce exact schema bounds (`cargaNumber` <= 40, `loja` <= 80, `setor` <= 80, `empresa` <= 100, `labelTimestamp` <= 40, `notes` <= 240); no arbitrary keys or base64 blobs are permitted in Firestore.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write on `/users/uid1/labelDays/2026-12-29`.
2. Authenticated user with `email_verified: false` attempting to create a `LabelDay` or `LabelEntry`.
3. Cross-tenant read/list: `uid2` attempting to read or list `/users/uid1/labelDays`.
4. Cross-tenant identity spoofing: `uid2` writing to `/users/uid2/labelDays/2026-12-29` with `ownerId: "uid1"`.
5. Shadow field injection on create: `LabelEntry` including unexpected `"isAdmin": true` or `"photoBase64": "..."`.
6. Ghost field injection on update: updating `LabelEntry` with `"extraField": "hack"`.
7. Resource poisoning on document ID: creating `/users/uid1/labelDays/2026-12-29/labels/<150-char-invalid-id>` or invalid characters (`$bad!`).
8. Invalid `dateKey` format: creating `LabelDay` at `/users/uid1/labelDays/29-12-2026` instead of `YYYY-MM-DD`.
9. Oversized string payload: `cargaNumber` of length 41 or `notes` of length 241.
10. Orphaned subcollection write: creating a `LabelEntry` without a parent `LabelDay` document existing or being atomically created.
11. Immutable field mutation: attempting to update `ownerId`, `dateKey`, or `createdAt` on an existing `LabelEntry`.
12. Client-forged timestamp: creating or updating a document with a manual past/future `Timestamp` instead of `request.time`.

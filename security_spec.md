# Security Specification — NOOR SIMU Cloud Saves

## Data Invariants
1. **Default Deny**: All paths not explicitly matched are denied for both read and write.
2. **PII Isolation**: `/users/{userId}` holds `email` and is readable/writable strictly by `request.auth.uid == userId`. Collection listing on `/users` is disabled (`allow list: if false`).
3. **Owner-Only Cloud Saves**: `/users/{userId}/saves/{saveId}` is readable/writable/deletable strictly by `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true`), and requires an existing parent `/users/{userId}` profile. Collection listing is disabled (`allow list: if false`) since the client reads/writes the deterministic `saves/latest` document.
4. **Strict Keys & Schema**: Every `create` verifies exact required + allowed keys via `hasAll` and `hasOnly`. Every `update` validates the full resulting document via `isValidUserProfile` / `isValidStationSnapshot` AND constrains modified fields with `diff(existing()).affectedKeys().hasOnly(...)`.
5. **Immutable Fields**: `uid`, `ownerId`, `schemaVersion`, and `createdAt` cannot change after creation.
6. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **ID Poisoning & Payload Limits**: Path IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` chars. Strings enforce `.size()` bounds matching `firebase-blueprint.json`. `stateData` must be a `map` with bounded top-level key count (`<= 60`).

## "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of profile**: `GET /users/alice` with `auth = null`.
2. **Cross-user PII read**: `GET /users/alice` with `auth.uid = "bob"`.
3. **User enumeration**: `LIST /users` with `auth.uid = "bob"`.
4. **Unverified email save write**: `CREATE /users/alice/saves/latest` with `email_verified = false`.
5. **Shadow / ghost field injection on profile create**: `{ uid, email, displayName, createdAt, updatedAt, role: "admin" }`.
6. **Identity spoofing on profile create**: `CREATE /users/alice` with `uid: "bob"` while `auth.uid = "alice"`.
7. **Identity spoofing on save create**: `CREATE /users/alice/saves/latest` with `ownerId: "bob"`.
8. **Invalid path ID poisoning**: `CREATE /users/alice/saves/bad$id` (fails `isValidId`).
9. **Immutable field overwrite on update**: `UPDATE /users/alice/saves/latest` changing `createdAt` or `ownerId`.
10. **Forged client timestamp**: `CREATE /users/alice/saves/latest` with `createdAt: "2020-01-01T00:00:00Z"` (`!= request.time`).
11. **Value poisoning (invalid enum/type)**: `UPDATE /users/alice/saves/latest` with `cameraMode: "fly_hack"` or `stateData: "json_string"`.
12. **Oversized string / DoW attack**: `UPDATE /users/alice/saves/latest` with `label` length `> 80`.

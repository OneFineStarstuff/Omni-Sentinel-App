# Security Specification — GIEN Omni-Sentinel Firestore Rules

## 1. Data Invariants
1. Every document in `/users/{userId}/audit_records/{recordId}` must belong strictly to the authenticated user (`request.auth != null && request.auth.uid == userId && incoming().userId == request.auth.uid`).
2. Document IDs (`userId`, `recordId`) must satisfy `isValidId(id)` (`id is string && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\-]+$')`).
3. Every write (`create`, `update`) must pass `isValidSupervisoryAuditRecord(incoming())` enforcing strict string length bounds, valid enum values for `recordType`, numeric bounds for `sSysScore`, and temporal integrity (`createdAt is timestamp && createdAt <= request.time`).
4. Immutable fields (`userId`, `createdAt`, `pqcSignatureHash`) cannot be mutated during `update`.

## 2. The "Dirty Dozen" Payloads
1. **Unauthenticated Read/Write**: `auth = null` attempting `get`, `list`, or `create` on `/users/alice_123/audit_records/rec_1`.
2. **Cross-User Read/Write (PII/Tenant Isolation Breach)**: `auth.uid = "bob_456"` attempting `get`, `list`, `create`, `update`, or `delete` on `/users/alice_123/audit_records/rec_1`.
3. **Identity Spoofing Payload**: `auth.uid = "alice_123"` creating `/users/alice_123/audit_records/rec_1` with `{ "userId": "bob_456", ... }`.
4. **Shadow Update / Ghost Field Injection**: Updating or creating with an undeclared field `{ ..., "isAdmin": true }`.
5. **Resource Poisoning (Oversized Title)**: Creating a record with `title` length > 200 characters.
6. **ID Poisoning**: Creating a document with an invalid or >128-char `recordId`.
7. **Enum Bypass**: Setting `recordType` to `"UNAUTHORIZED_TYPE"` outside `['SNAPSHOT_EXPORT', 'SECURITY_SANDBOX_BREACH', 'SGR_028_FILING']`.
8. **Type Confusion on Score**: Setting `sSysScore` to a string `"0.184"` or negative number `-5`.
9. **Future Timestamp Injection**: Setting `createdAt` to a timestamp in the future (`> request.time`).
10. **Immortal Field Mutation (`createdAt`)**: Updating `createdAt` to a newer timestamp after creation.
11. **Immortal Field Mutation (`pqcSignatureHash`)**: Attempting to tamper with `pqcSignatureHash` on update.
12. **Missing Required Keys on Create**: Omitting `pqcSignatureHash` or `roleView` on document creation.

## 3. Red Team Audit & Conflict Report
- **Identity Spoofing**: Blocked by `request.auth.uid == userId && incoming().userId == request.auth.uid` on create and `incoming().userId == existing().userId` on update.
- **Shadow Update**: Blocked by `incoming().keys().hasOnly(...)` on create and `incoming().diff(existing()).affectedKeys().hasOnly(['title', 'roleView', 'updatedAt'])` on update.
- **Value Poisoning**: Blocked because `isValidSupervisoryAuditRecord(incoming())` wraps both `create` and `update`.

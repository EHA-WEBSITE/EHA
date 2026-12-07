# EHA Cloud Vault Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Gate**: All collections outside `/admins`, `/users`, `/eha_vault_users`, `/eha_vault_features`, `/eha_vault_settings`, and `/eha_signup_requests` are strictly denied.
2. **Verified Identity & Admin Isolation**: Every write requires `request.auth != null && request.auth.token.email_verified == true`. Only the bootstrapped administrator (`issa.hesham20@gmail.com` with `email_verified == true` or verified `/admins/{uid}` marker) can read, list, create, update, or delete `/eha_vault_users`, `/eha_vault_features`, and `/eha_vault_settings`.
3. **Zero Privilege Escalation**: Standard users creating `/users/{userId}` MUST supply `role == 'user'`, `uid == request.auth.uid`, and cannot mutate `role` or `createdAt` or `uid` on update. Standard verified users creating `/eha_signup_requests/{requestId}` MUST supply `status == 'pending'`, `uid == request.auth.uid`, and `email == request.auth.token.email`.
4. **PII Isolation**: Password hashes, encrypted passcodes, recovery hashes, emails, and user vault records reside strictly in `/eha_vault_users` (admin-only), `/users/{userId}` (owner-only or admin-only), and `/eha_signup_requests/{requestId}` (owner-only or admin-only). No blanket `isSignedIn()` reads are allowed.
5. **Strict Schema & Bounds**: Every document enforces exact key allowlists (`keys().hasAll(...) && keys().hasOnly(...)`), regex ID validation (`^[a-zA-Z0-9_\-]+$`, max 128 chars), strict string length limits, bounded arrays (`.size() <= 50`), and server-timestamp enforcement (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Vault Read**: `request.auth == null` reading `/eha_vault_users/u1` -> DENIED.
2. **Unverified Admin Email Spoof**: `request.auth.token.email == 'issa.hesham20@gmail.com'` with `email_verified == false` reading `/eha_vault_users/u1` -> DENIED.
3. **Non-Admin User Listing Vault**: Standard verified user `uid: 'student1'` listing `/eha_vault_users` -> DENIED.
4. **Self-Role Escalation on Create**: Student creating `/users/student1` with `{ role: 'admin', ... }` -> DENIED.
5. **Post-Create Role Escalation on Update**: Student updating `/users/student1` changing `role` from `'user'` to `'admin'` -> DENIED.
6. **Shadow Ghost Field Injection**: Admin or user adding `{ isSuperAdmin: true }` alongside valid fields on `/users/student1`, `/eha_vault_users/u1`, or `/eha_signup_requests/req1` -> DENIED.
7. **UID Spoofing**: User `student1` creating `/users/student1` or `/eha_signup_requests/req1` with `uid: 'other_uid'` -> DENIED.
8. **Cross-Owner Profile / Request Read**: User `student1` reading `/users/student2` or `/eha_signup_requests/req_of_student2` -> DENIED.
9. **ID Poisoning**: Creating `/eha_vault_users/bad$id..with..chars` or >128 char ID -> DENIED.
10. **Value / Size Exhaustion Attack**: Creating `/eha_vault_users/u1` with 2MB `name` or >50 items in `allowedSections` -> DENIED.
11. **Backdated Timestamp Spoofing**: Setting `syncedAt` or `createdAt` to a past timestamp (`!= request.time`) -> DENIED.
12. **Admin Collection Hijack / Self-Approval**: Non-admin user writing `/admins/attackerUid` OR creating `/eha_signup_requests/req1` with `status: 'approved'` -> DENIED.

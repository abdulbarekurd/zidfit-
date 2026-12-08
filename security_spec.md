# ZindooFit Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `users/{userId}` contains `email` and health metrics; ONLY the owner (`request.auth.uid == userId`) or verified Admin (`abdulkurdish862@gmail.com` with `email_verified == true`) may read or list `users`.
2. **RBAC Privilege Separation**: On self-creation of `users/{userId}`, `role` MUST equal `'user'` and `vipStatus` MUST equal `'free'`. Non-admins cannot mutate `role`, `vipStatus`, or `vipPlan`.
3. **Immutable Ownership & Timestamps**: `uid` / `userId` / `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **Terminal State Locking on Payments**: `payment_requests` created by users MUST have `status == 'pending'`. Once `approved` or `rejected`, non-admins cannot update the request. Only Admin can transition `status`.
5. **Notification Targeting**: Non-admins can only read `notifications` where `targetUid == 'all'` or `targetUid == request.auth.uid`. Only Admin can create, update, or delete `notifications`.
6. **Master Gate**: Subcollections under `users/{userId}/...` verify parent `users/{userId}` exists and belongs to `request.auth.uid` (or `isAdmin()`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Promote Admin**: User creates `users/{uid}` with `role: "admin"`.
2. **Self-Activate VIP**: User updates `users/{uid}` setting `vipStatus: "active"`.
3. **Ghost Field Injection**: User updates `users/{uid}` adding `{ isVerified: true }`.
4. **Cross-User PII Read**: User A reads `users/{userB}`.
5. **Blanket User List**: User A runs `list` on `users`.
6. **Spoofed Email Unverified**: Unverified token claiming `abdulkurdish862@gmail.com` attempts admin read.
7. **Payment Auto-Approve**: User creates `payment_requests/{id}` with `status: "approved"`.
8. **Payment Terminal Tamper**: User updates an already `'approved'` `payment_requests/{id}`.
9. **Spoofed Notification Broadcast**: Regular user creates doc in `notifications`.
10. **Targeted Alert Snooping**: User A reads a `notifications/{id}` targeted to `targetUid: "userB"`.
11. **1MB ID Poisoning**: User writes doc with 1,500-char ID or invalid characters (`foo/../../bar`).
12. **Fake Timestamp Injection**: User creates `payment_requests/{id}` with `createdAt` backdated to 2020 instead of `request.time`.

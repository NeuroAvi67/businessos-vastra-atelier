# Security Specification — BUSINESSOS (Vastra Atelier)

## 1. Data Invariants
1. **Single Privileged Admin**: Only the verified owner (`neuroavi67@gmail.com`) or an existing `/admins/{uid}` entry (which only Admin can create) holds `isAdmin()`. Public user sign-ups can only create `/profiles/{uid}` with `role: "customer"`.
2. **Staff Escalation Lock**: Staff applications in `/staffApplications` must start with `status: "pending"`, `permissions: []`, and `requestedRole` in `["merchandiser", "inventory_manager", "support_agent"]`. Only Admin may approve, reject, suspend, revoke, or modify `/staffAccounts/{uid}`.
3. **Admin-Only Live Publishing**: Staff with `manage_products` or `manage_theme` may write `status: "draft"` products or `/websiteSettings/draft`, but **ONLY Admin** may set `product.status == "published"`, write `/websiteSettings/live`, or write `/publishedVersions/*`.
4. **Customer PII & Order Isolation**: `/profiles/{uid}` and `/orders/{orderId}` are strictly restricted to the owning `uid` (`customerUid == request.auth.uid`) or privileged Admin/authorized Staff. List queries enforce `resource.data.customerUid == request.auth.uid`.
5. **Immutable Ledgers**: `/inventoryMovements`, `/publishedVersions`, and `/adminActivityLogs` cannot be modified or deleted once created (except Admin rollback reads snapshots and creates a new version).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Admin Self-Promotion on Profile Create**: `profiles/user1` create with `role: "admin"`. -> MUST BE DENIED.
2. **Profile Role Escalation on Update**: `profiles/user1` update changing `role` from `"customer"` to `"staff"`. -> MUST BE DENIED.
3. **Staff Self-Approval**: `staffApplications/app1` create with `status: "approved"` or `permissions: ["manage_products"]`. -> MUST BE DENIED.
4. **Staff Writing Live Website Settings**: Approved staff attempts `websiteSettings/live` write. -> MUST BE DENIED.
5. **Staff Publishing a Product**: Approved merchandiser attempts to set `products/p1` `status: "published"`. -> MUST BE DENIED.
6. **Customer Reading Another Customer's Order**: `user2` attempts `orders/order_of_user1` `get` or unfiltered `list`. -> MUST BE DENIED.
7. **Order Spoofing Customer UID**: `user1` creates `orders/o1` with `customerUid: "user2"`. -> MUST BE DENIED.
8. **Shadow Field Injection on Profile**: `user1` creates `profiles/user1` with extra `isSuperUser: true` field. -> MUST BE DENIED.
9. **ID Poisoning**: Document creation with 200-character or slash-containing ID. -> MUST BE DENIED.
10. **Unverified Email Admin Spoof**: Token has `email: "neuroavi67@gmail.com"` with `email_verified: false`. -> MUST BE DENIED.
11. **Inventory Ledger Tampering**: Staff attempts to `delete` or `update` an existing `/inventoryMovements/m1` record. -> MUST BE DENIED.
12. **Review Auto-Approval Spoofing**: Customer creates `/reviews/r1` with `moderationStatus: "approved"` or `verifiedPurchase: true`. -> MUST BE DENIED unless Admin.

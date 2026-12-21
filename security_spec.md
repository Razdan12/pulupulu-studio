# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/films/{filmId}` MUST have `ownerId == request.auth.uid`. Users can only `get`, `list`, `create`, `update`, and `delete` their own films.
2. **Verified Identity on Writes**: All mutations (`create`, `update`, `delete`) require an authenticated user with `request.auth.token.email_verified == true`.
3. **Zero Shadow Fields**: Document creation MUST contain strictly the 20 whitelisted keys (`hasAll` + `hasOnly`). Updates MUST use `affectedKeys().hasOnly(...)` and pass `isValidFilm(incoming())`.
4. **Immutable Audit Fields**: `ownerId` and `createdAt` can NEVER change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Payload & Path Hardening**: `filmId` MUST match `^[a-zA-Z0-9_\-]+$` (<= 128 chars) on single-doc operations. Every string has an explicit `.size()` bound; `palette.size() == 4`; `beats.size() >= 1 && beats.size() <= 24`.
6. **Query Enforcer**: `allow list` MUST explicitly enforce `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Read**: `get /films/film_1` with `auth = null`.
2. **Cross-User Read**: `get /films/film_alice` by `uid = "bob"`.
3. **Unscoped List Query**: `list /films` without `where('ownerId', '==', uid)` by `uid = "bob"`.
4. **Unverified Email Create**: `create /films/film_1` with `auth.token.email_verified = false`.
5. **Identity Spoofing Create**: `create /films/film_1` by `uid = "bob"` with `ownerId: "alice"`.
6. **Shadow / Ghost Field Injection**: `create /films/film_1` containing an extra field `isAdmin: true`.
7. **Client Timestamp Forgery**: `create /films/film_1` with client-forged `createdAt` (`!= request.time`).
8. **ID Poisoning**: `create /films/bad$id..with..spaces` violating `isValidId(filmId)`.
9. **Resource Exhaustion (Oversized String)**: `create /films/film_1` with `title` length > 140 or `renderScript` > 60,000 chars.
10. **Array Bomb**: `create /films/film_1` with `beats` array of 25 items (`> 24`) or `palette` with 5 items (`!= 4`).
11. **Owner Hijack Update**: `update /films/film_alice` changing `ownerId` or `createdAt`.
12. **Value Poisoning Update**: `update /films/film_alice` changing whitelisted key `aspect` to `"4:3"` or `title` to `12345` (non-string).

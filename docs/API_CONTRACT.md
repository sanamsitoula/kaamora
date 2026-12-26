# API contract for client developers

The machine-readable contract is `docs/openapi.yaml` (also served at `/api/schema/`, Swagger UI at
`/api/docs/`). It is generated from the backend; never edit it by hand.

- Base path `/api/v1`. Every path ends with `/`.
- Money is integer **paisa**. Never calculate a price, payout or permission in a client. Use
  `/bookings/quote/` for prices.
- Timestamps are ISO 8601 with an offset. Send UTC or an explicit offset.
- Errors: `{"error": {"code", "message", "fields": {name: [messages]}}}`. 400 validation, 401 signed
  out, 403 wrong role, 404 not found or not yours, 409 business rule (show `message`), 429 slow down.
- Paginated lists: `{count, next, previous, results}` with `?page=` and `?page_size=` (max 100).
  Some short lists are plain arrays; check the schema.

## Sign-in

1. `POST /auth/otp/request/ {phone}`. On a dev server the response has `debug_code`.
2. `POST /auth/otp/verify/ {phone, code}`. A 400 with `fields.role` means the phone is new: ask for
   account type and name, then resend the **same code** with `role` and `full_name`.
3. Operations staff use `POST /auth/staff/login/ {phone, password}`.

Access tokens last 15 minutes and go in `Authorization: Bearer`. On a 401, refresh once, retry once,
otherwise sign out. Refresh tokens **rotate**: concurrent requests must share a single refresh call,
and the new token must be stored before it is used.

- **Mobile:** the refresh token is in the body. Keep it in Keystore-backed storage or the Keychain.
- **Browser:** send `X-Client: web` or `X-Client: admin` on all `/auth/` calls, with credentials. The
  refresh token arrives as an HttpOnly cookie. Keep the access token in memory only. On page load call
  `POST /auth/refresh/`, then `GET /me/`.

## Flows

- **Customer:** catalog, quote, create booking, track, cancel, review, dispute.
- **Student:** profile, availability, KYC upload (multipart `doc_type`, `file`) and submit; accept or
  decline offered bookings, check in, check out; browse `/shifts/`, apply, `/applications/`
  withdraw/check-in/check-out; `/payouts/`.
- **Business:** profile, KYC, jobs, shifts, applicants approve/reject/no-show, close or cancel shift.
- **Operations:** everything under `/ops/`.

## Safe retries, app updates and account deletion

- `POST /bookings/` accepts an `Idempotency-Key` header (UUID made once per filled-in form). A repeat
  with the same key returns the booking already made, with 201. Reuse the key on retry after a timeout.
- `GET /app-version/?platform=android|ios` (public) returns
  `{minimum_version, latest_version, store_url, privacy_policy_url}`. Versions are `MAJOR.MINOR.PATCH`;
  compare numerically. Below `minimum_version` the app shows a blocking update screen. If the call
  fails, let the user continue. `store_url` and `privacy_policy_url` can be empty strings.
- `POST /me/delete/ {"confirm": true}` returns 204, ends every session and removes personal data. It
  returns 409 with a message while work, payouts or disputes are open. Not available to staff.
- Reusing an `Idempotency-Key` with different details returns 409 with code
  `idempotency_key_reused`: the earlier request went through. Any other 409 has code `conflict`.

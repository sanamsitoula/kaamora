# Reviews

Every task is rechecked by an agent that did not build it. Severity is the reviewer's.

## Backend

| Round | Reviewer | Result | Outcome |
|---|---|---|---|
| 1 | Django reviewer | Block: 2 critical, 7 high, 6 medium | all fixed |
| 1 | Security audit | 0 critical, 4 high, 8 medium, 6 low | fixed, except the accepted risks below |
| 2 | Python reviewer, running attacks and races | Block: 5 high, 6 medium, 3 low | all fixed, with tests in `tests/test_second_review.py` |
| 3 | Django reviewer, round 2 fixes only | Pass: 2 medium, 2 low | all fixed, with tests; these last fixes were checked by tests, not by another reviewer |

Round 2, high: phone photos in MPO format crashed the KYC upload; options in `DATABASE_URL` such as
`sslmode` were dropped; a business could undo an attendance correction and leave a student unpaid;
suspended businesses and suspended customers could still receive a student.

Round 2, medium: suspension could deadlock with accept and check-in; a KYC rejection could miss an
assignment in progress; deleting an account reset its SMS limits; a late check-in could claim full
pay; some ledger mistakes could not be corrected; signed KYC links reached the logs.

Round 3: an interrupted rejection could not be finished by repeating it; students turned away from a
suspended business were recorded as no-shows; a Redis outage silenced error alerts; check-in times
were missing for bookings in progress during the upgrade.

## iOS

| Round | Reviewer | Result | Outcome |
|---|---|---|---|
| 1 | Swift reviewer, reading only | Fail: 2 compile findings, 2 medium, 8 low | the runtime findings that were taken up are fixed; the compile findings are disputed |

The reviewer said `@Environment` private properties hide the memberwise initializer. The author and
lead disagree. **The app has never been compiled**, so the first macOS CI run decides.

After the review, the server gained a separate error code for a reused booking key, and iOS uses it.

## Android

| Round | Reviewer | Result | Outcome |
|---|---|---|---|
| 1 | Kotlin reviewer, reading only | Pass: 3 medium, 7 low | all fixed; 72 unit tests, lint and release build pass |
| 2 | Run on an emulator (Android 17, API 37) against the live API | 1 display bug | fixed: text on tickets was drawn in the error colour |

Tried on the emulator: sign in, refresh, accept a gig, check in, session kept after a restart, double
tap on Back, dark mode, shifts, earnings after a payout. Not tried on a device: KYC photo upload, the
customer screens, disputes, account deletion, the refusal of an early check-out, the release build,
TalkBack.

## Web and admin

| Round | Reviewer | Result | Outcome |
|---|---|---|---|
| 1 | React reviewer, reading only | Fail: 2 high, 7 medium, 6 low | all fixed, with tests for the high ones |
| 2 | TypeScript reviewer, round 1 fixes only | Pass with warnings: 1 medium, 2 low | all fixed; tests for the first two |

High, both fixed: while offline, pages loaded forever and money actions were queued and could be sent
twice; a failed refresh was hidden, so a paid payout could stay listed as "To pay".

Fixed in the API from the same review: signing out ends the whole session even while a token refresh is
running, and messages about amounts are in rupees.

## Public website and separate sign-in pages

| Round | Reviewer | Result | Outcome |
|---|---|---|---|
| 1 | React reviewer, reading only | Block: 6 high, 5 medium, 8 low | all high and medium fixed; two low left open |
| 2 | Accessibility reviewer, after the redesign, reading only | Not ready: 3 high, 2 medium, 5 low | all ten changed; not reviewed again |

High: areas could stay on "Loading" for visitors; error text was invisible on coloured bands; three
claims (who is checked, age limits, account deletion) promised more than the system does; the header
could overflow on small phones. Left open: an unknown address under `/customer/` shows the public
layout to signed-in people, and changing account type during sign-up needs a new code.

Round 2, high: focus rings did not show on the main buttons on marigold or on the selected booking
stage, and phones lost the Morning, Afternoon and Evening labels of the example week. Not yet checked:
a screen reader, forced colours, 200% zoom, and the student and home pages at 320 px in a browser.

## CI/CD and deployment

| Round | Reviewer | Result | Outcome |
|---|---|---|---|
| 1 | Security reviewer | No secrets found; 1 problem that would fail CI, 7 others | all fixed |

Fixed: backup scripts could not run in CI; Python dependencies are now locked with hashes and the base
image is pinned; the health check works for load balancers; the hosting guide no longer suggests a
service without persistent storage. All workflows except the deployment have since passed on GitHub, including
the Docker image and the iOS build and tests.

## End-to-end run

On 26 December 2026, on local demo data: a customer booked, operations assigned a student, the student
accepted and checked in on the Android app, operations settled the booking, recorded the payment and
paid the student. Paying the student before the money arrived and recording too much were both refused.
The reconciliation report balanced: NPR 375 billed, NPR 318.75 paid out, NPR 56.25 commission.

## Accepted risks

- Wrong guesses can block sign-in codes for someone else's number for a short time.
- Staff sign in with a password only. Add a second factor, or put admin behind a VPN, before launch.
- The audit log is append-only by convention, not enforced by the database.
- One `SECRET_KEY` signs tokens, links and codes.
- A business declares for itself whether a job is a home visit.
- Pillow has a known vulnerability (CVE-2026-137940) in a function this project does not use. No fixed
  release was listed at the time of the audit.

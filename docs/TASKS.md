# Tasks

Each task is built by one party and rechecked by a different agent. Findings and fixes are in
[REVIEWS.md](REVIEWS.md).

| # | Task | Built | Rechecked by another agent | Status |
|---|---|---|---|---|
| 1 | Project setup, PostgreSQL, settings | yes | three rounds | done |
| 2 | Accounts, OTP, roles, sessions | yes | three rounds | done |
| 3 | Profiles and KYC | yes | three rounds | done |
| 4 | Catalog and bookings | yes | three rounds | done |
| 5 | Jobs, shifts, attendance | yes | three rounds | done |
| 6 | Payments, payouts, reviews, disputes | yes | three rounds | done |
| 7 | Swagger / OpenAPI | yes | with the backend | done |
| 8 | Web app (customer, student, business) | yes | two rounds | done |
| 9 | Admin app | yes | two rounds | done |
| 10 | Android app (Kotlin, Compose) | yes | one round, passed | done; needs a real device |
| 11 | iOS app (Swift, SwiftUI) | yes | one round, failed; fixes made | done: builds and passes its tests in CI; needs a real device |
| 12 | Security audit | yes | rechecked in backend rounds 2 and 3 | done; see accepted risks |
| 13 | CI/CD and Amplify configuration | yes | one round, fixed | CI passes; deployment has never run |
| 15 | Public website and separate sign-in pages | yes | two rounds, fixed | done; company details and legal text missing |
| 14 | Run everything together | yes | | API, web, admin and Android (emulator) run together; iOS needs a Mac |

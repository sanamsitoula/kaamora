# KaamSathi

A gig marketplace for students in Nepal: households book vetted students, businesses fill shifts, and
an operations team verifies people and reconciles every rupee. (KaamSathi is a working name.)

| Folder | What it is |
|---|---|
| `backend/` | Django 6 + REST API, PostgreSQL. All business rules live here. |
| `web/` | React app for customers, students and businesses |
| `admin/` | React dashboard for operations |
| `android/` | Native app, Kotlin and Jetpack Compose |
| `ios/` | Native app, Swift and SwiftUI |
| `docs/` | API contract, OpenAPI schema, design system, tasks, reviews, deployment |

## Run it locally

Needs Python 3.12+, Node 24+ and PostgreSQL 17 (Docker works: `docker compose up -d`).

```bash
cd backend
python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                              # then set a long random SECRET_KEY
python manage.py migrate && python manage.py createcachetable
python manage.py seed_demo                        # prints the demo sign-ins once
python manage.py runserver 127.0.0.1:8000
```

- Swagger UI: http://localhost:8000/api/docs/
- Web: `cd web && npm ci && npm run dev` (port 5173). Admin: same in `admin/` (port 5174).
- Android and iOS: see `android/README.md` and `ios/README.md`.

A development server returns sign-in codes in its responses. **Never expose it to a network.**

## Check it

```bash
cd backend && ruff check . && pytest -n 4 --cov
cd web && npm run lint && npm run typecheck && npm test && npm run build    # same in admin/
cd android && ./gradlew assembleDebug testDebugUnitTest lintDebug
```

CI runs all of this on every pull request, plus the iOS build on macOS when `ios/` changes. See `docs/DEPLOYMENT.md`.

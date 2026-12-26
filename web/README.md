# KaamSathi web

Customer, student and business portals. React, TypeScript, Vite.

```bash
npm ci
cp .env.example .env
npm run dev          # http://localhost:5173 (the API accepts X-Client: web from this origin only)
```

| Command | What it does |
|---|---|
| `npm run gen:api` | Rebuild `src/api/schema.d.ts` from `../docs/openapi.yaml` |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm test`, `npm run test:coverage` | Tests |
| `npm run build` | Production files in `dist/`. Needs `VITE_API_URL` |

## Deploying as a static site (for example AWS Amplify)

- Build command `npm ci && npm run build`, output folder `dist`, Node 22 or newer.
- Set `VITE_API_URL` to the full API address, such as `https://api.example.com/api/v1`. The build
  stops if it is missing. Its origin is written into the page's Content-Security-Policy, so a new API
  address needs a new build.
- Serve `index.html`, with status 200, for every path that is not a file.
- The sign-in cookie is `SameSite=Strict`. The site and the API must share a registrable domain, such as
  `app.example.com` and `api.example.com`. On a host-provided address under another domain the browser
  never sends the cookie, and people are signed out on every reload.
- Add this site's exact origin to the backend's list of allowed web origins.

The build adds the Content-Security-Policy as a meta tag. These headers cannot be set that way, so add
them in the host's custom headers:

```yaml
customHeaders:
  - pattern: "**"
    headers:
      - { key: Content-Security-Policy, value: "frame-ancestors 'none'" }
      - { key: X-Content-Type-Options, value: nosniff }
      - { key: Referrer-Policy, value: strict-origin-when-cross-origin }
      - { key: Permissions-Policy, value: "camera=(), microphone=(), geolocation=()" }
      - { key: Strict-Transport-Security, value: "max-age=31536000; includeSubDomains" }
```

## How it fits together

- `src/api`: HTTP client. The access token is held in memory; the refresh token is an HttpOnly cookie that
  scripts cannot read. All requests that need a new token share one refresh, also across tabs.
- `src/lib/time.ts`: all times are shown and typed in Nepal time (UTC+05:45), whatever the browser's zone.
- `src/lib/money.ts`: typed rupees become integer paisa by handling digits, never decimals.
- `src/features/public`: pages anyone can open. Fill in `company.ts` before launch; the terms and privacy
  pages are drafts for a lawyer. `/delete-account` is the public page that Google Play asks for.
- `src/features/auth`: `/sign-in` asks which account, then `/customer/sign-in`, `/student/sign-in` and
  `/business/sign-in`. The account type decides what opens, not the page.
- `src/features/<area>`: screens. Prices, pay and permissions always come from the API.

Much of the plumbing (`src/api`, `src/auth`, most of `src/components` and `src/lib`) is copied in the
admin app, so that each app builds and deploys alone. Fix a bug there in both places.

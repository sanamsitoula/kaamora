# Deployment

## Pipeline

| Workflow | When | What |
|---|---|---|
| `ci.yml` | every push and pull request | API: lint, security scan, dependency audit, migration and schema drift, tests on PostgreSQL, backup and restore. Web and admin: types, lint, tests, build, audit. Android: build, tests, lint, release build. On `main` it also publishes the API image to `ghcr.io`, tagged by commit. The package may start private: check its visibility, and give the host pull credentials if it is. |
| `ios.yml` | changes in `ios/` | build and test on macOS, unsigned |
| `deploy.yml` | after CI passes on `main` | web and admin to AWS Amplify, once the variables below exist |

## Web and admin on AWS Amplify

One Amplify app per folder; each has an `amplify.jsonc`. First time, from a signed-in terminal:

```bash
aws login
cd web   && VITE_API_URL=https://api.<your-domain>/api/v1 npm run build && aws amplifygen3 deploy --prebuilt
cd admin && VITE_API_URL=https://api.<your-domain>/api/v1 npm run build && aws amplifygen3 deploy --prebuilt
```

The first deploy creates the two apps and goes to the `preview` environment. Production deploys use
`--env production`.

For automatic releases:

1. In IAM, register GitHub's OIDC provider (`token.actions.githubusercontent.com`, audience
   `sts.amazonaws.com`) and create a deploy role. Its trust policy must require both
   `aud = sts.amazonaws.com` and `sub = repo:sanamsitoula/kaamora:environment:production`; without the
   `sub` condition any GitHub repository could use the role. Give it only the Amplify permissions a
   deploy needs, scoped to the two apps.
2. In GitHub, create the `production` environment with a required reviewer, limited to `main`.
3. Set the repository variables `AWS_DEPLOY_ROLE_ARN`, `AWS_REGION` and `VITE_API_URL`.

Do not also connect the repository inside Amplify: that would deploy on every push, before CI finishes.

**Use your own domain.** The API's sign-in cookie is `SameSite=Strict`, so the browser sends it only
when the sites share a parent domain: `app.example.com`, `ops.example.com` and `api.example.com`. On the
default Amplify addresses people are signed out on every page reload.

Amplify cannot set response headers for a plain static site, so the content security policy ships in a
`<meta>` tag. That form cannot carry `frame-ancestors`; put CloudFront in front if you need it, at
least for admin.

## API

Amplify hosts the web apps, not this Django service. Run the published image on a container host
(for example Amazon ECS) with managed PostgreSQL and Redis. Three processes use the same image:
the web server (default command), `celery -A config worker` and `celery -A config beat -s /tmp/beat`. Run
`python manage.py migrate` once per release first.

Required settings: `SECRET_KEY`, `ALLOWED_HOSTS`, `DATABASE_URL`, `REDIS_URL`, `NUM_PROXIES`,
`SMS_BACKEND`, `WEB_ORIGINS`, `ADMIN_ORIGINS`. The service refuses to start if a critical one is unsafe.
Also set `ERROR_ALERT_EMAILS` and `EMAIL_URL`, `PRIVACY_POLICY_URL`, and `TRUST_X_FORWARDED_PROTO=true`
behind a proxy that overwrites that header. Limit request bodies to 6 MB at the proxy.

Point the load balancer's health check at `/api/v1/health/`. It answers over plain HTTP and for any host
name, and returns 503 when the database is down.

KYC files are written to `/app/private_media`. Mount an encrypted, private, **persistent** volume there,
writable by user id 10001, or uploads vanish with the container. The backup job needs the same volume.

**Roll back** by starting the previous commit's image tag. Migrations must stay backward compatible for
one release.

## Backups

`scripts/backup.sh` saves the database and KYC files; run it daily to encrypted storage off the machine.
`scripts/test_restore.sh <folder>` restores into a scratch database and checks it; run it monthly.

## Before launch: needs a person

- Lawyer: minimum wage (placeholder NPR 101/hour), worker classification, e-commerce listing, privacy
  policy, KYC retention.
- An SMS provider class for `SMS_BACKEND`; until then real users cannot sign in.
- A second factor for staff, or admin behind a VPN.
- Google Play and Apple developer accounts, signing keys, real-device testing.

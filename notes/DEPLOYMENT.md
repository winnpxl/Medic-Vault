# Deployment

Production runs on two hosts. Both deploy automatically when `main` changes.

| Part | Host | URL |
| --- | --- | --- |
| Front end (built Vite app) | Vercel | https://medic-vault.vercel.app |
| API (Express server) + PostgreSQL | Railway | https://medic-vault-production.up.railway.app |
| Auth + user profiles | Firebase project `medicvault` | https://console.firebase.google.com/project/medicvault |

## How a request flows

```
browser ──► medic-vault.vercel.app
              ├─ /api/*  ──rewrite──► Railway (Express) ──► Railway Postgres (private network)
              └─ else    ──► static files, falling back to index.html
```

- `vercel.json` rewrites `/api/*` to Railway. The browser sees one origin, so there is no CORS between front end and API.
- The Railway URL also serves the full app on its own, because Express serves `dist/` in production.

## Release flow

1. Open a PR. **CI** (`.github/workflows/ci.yml`) runs lint, checks that migrations match the schema, applies migrations to a Postgres service container, runs the tests against it, and builds. Vercel builds a preview deployment.
   - Previews require a Vercel login.
   - Google sign-in doesn't work on preview URLs because they aren't Firebase authorized domains. Use email/password there.
2. Merge to `main`. Vercel and Railway deploy production independently of CI. The final CI step starts the production server against disposable Postgres and checks it locally. Passing CI alone does not verify live hosting.
3. Check: `curl https://medic-vault-production.up.railway.app/health` should return `{"status":"ok","env":"production"}`.

Rolling back: redeploy an earlier deployment from the Railway dashboard (Deployments → ⋯ → Redeploy), and in Vercel use Deployments → ⋯ → Promote to Production. You can also revert the commit on `main`.

## Staging

The manual **Deploy staging** workflow targets a separate Railway environment named `staging`. It requires a successful push CI run for the requested `main` commit. It deploys the full Express service, which serves both the Vite build and the API from the same origin. Production deployments still run independently.

1. In an active Railway project, provision an isolated `staging` environment with its own PostgreSQL service and volume. Connect the `medic-vault` service to this repository, configure the build and start commands below, and disable automatic deployments for staging. Use `/ready` for the health check.
2. Set the service variables below with staging-only Firebase configuration, a staging database reference, and the staging origin for CORS. Add that domain in the staging Firebase project. Use synthetic data. Keep document storage disabled until the staging bucket and scanner are ready.
3. In GitHub Settings → Environments → staging, restrict deployments to `main`. Set variables `RAILWAY_PROJECT_ID` and `STAGING_URL` (HTTPS origin without a trailing slash). Add the [Railway project token](https://docs.railway.com/cli/deploying) scoped to staging as the environment secret `RAILWAY_STAGING_TOKEN`.
4. From GitHub Actions → Deploy staging, choose Run workflow on `main`. The job verifies the [Railway environment and Git commit](https://docs.railway.com/variables/reference), database readiness, production server, frontend, and rejection of unsigned API requests. Test signed-in flows separately.

## Recovering an offline production service

- Check the Railway project status and plan. Confirm `postgres-volume` is still attached to Postgres at `/var/lib/postgresql/data`. Preserve the existing volume and database variables.
- Start the existing Postgres service first. Verify its logs show a ready database and confirm backups before deploying pending migrations.
- Deploy the intended verified commit from the connected repository to `medic-vault`. The API applies migrations at startup. Check service logs and run `node scripts/check-deployment.mjs https://medic-vault-production.up.railway.app production COMMIT_SHA` with the full Git SHA. An unauthenticated request to `https://medic-vault.vercel.app/api/workspaces` should also return HTTP 401 with JSON.

## Railway

- Project `medic-vault`, service `medic-vault`, environment `production`.
- Source is GitHub `winnpxl/Medic-Vault`, branch `main`. The Railway GitHub App must have access to the repo.
- Service config is **Infrastructure as Code** in `.railway/railway.ts` (replaces the deprecated `railway.json`): build (`npm run build`), start (`npm start`), `/health` healthcheck, restart on failure (5 retries), region and the `Postgres` database.
  - Preview changes with `railway config plan` (read-only); apply with `railway config apply`. Always read the plan first: removing a resource (e.g. the `Postgres` database) from the file would destroy it and its data.
  - Env vars are **not** managed by the file (`variables: { managed: false }`); set them in the Railway dashboard or with `railway variables`.
  - The `railway` npm package (dev dependency) is the SDK the file imports.
- Region: **EU West (Amsterdam, `europe-west4`)**, chosen as the closest Railway region to Nigeria. Change with `railway scale eu-west=1 us-west=0` (scale the old region to 0 in the same command). Keep Postgres in the same region.
- **Database:** Railway Postgres service `Postgres`, same region, reached over the private network through `DATABASE_URL`.
  - On boot the server applies pending migrations from `drizzle/` and skips demo seeding in production.
  - Backups: Railway Postgres has volume backups in the dashboard (Postgres → Backups). Turn on a schedule before real data.

### Environment variables (Railway)

| Variable | Value / source |
| --- | --- |
| `VITE_FIREBASE_*` (7 vars) | Firebase web app config (Project settings → Your apps). Needed at **build** time. |
| `FIREBASE_PROJECT_ID` | `medicvault` |
| `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Service account key (Project settings → Service accounts). Used for token revocation checks and to read roles from Firestore. |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (Railway reference variable, private network) |
| `TRUST_PROXY_HOPS` | `2` (Vercel rewrite + Railway edge), so rate limiting sees real client IPs |
| `CORS_ALLOWED_ORIGINS` | `https://medic-vault.vercel.app,https://medic-vault-production.up.railway.app` |

Manage them with `railway variables` or in the dashboard. Changing a variable redeploys the service.

## Vercel

- Builds the front end from `main` with the Vite preset. `vercel.json` holds the rewrites.
- It needs the same `VITE_FIREBASE_*` variables in Vercel project settings, because they are built into the bundle.
- If the Railway URL changes, update the destination in `vercel.json`.

## Firebase

- **Sign-in methods:** Email/Password and Google.
- **Authorized domains:** `localhost`, `medicvault.firebaseapp.com`, `medicvault.web.app`, `medic-vault.vercel.app`. Add any new production domain here, or Google sign-in will fail on it.
- **Firestore rules:** the source of truth is `firestore.rules` in the repo. Publish changes by pasting the file into Firestore → Rules → Publish.
  - Users can read and update their own `users/{uid}` profile but can't set or change `role`.
- **Roles:** the API reads `users/{uid}.role` (`staff`, `admin`, `super_admin`). Sign-up always creates `staff`. To grant a role or reset a password:

  ```
  npx tsx scripts/manage-user.ts <email> --role admin
  npx tsx scripts/manage-user.ts <email> --password '<new password>'
  ```

  This needs the service account variables in your local `.env`.

## Local development

```
cp .env.example .env    # then fill in the Firebase values (and the service account for role checks)
npm install
npm run dev             # Express + Vite on PORT (default 3000)
```

### Database

- Without `DATABASE_URL`, dev uses **PGlite** (Postgres in WASM, in-process), stored in `data/pglite/` (gitignored). Delete that folder to start fresh. Tests use an in-memory PGlite.
- Set `DATABASE_URL` to use a real Postgres instead (e.g. `railway connect Postgres` / a local install).
- Schema lives in `server/db/schema.ts`. After changing it:

  ```
  npm run db:generate -- --name <short-description>   # writes SQL to drizzle/
  npm run db:migrate                                  # applies it (also happens on server start)
  ```

  Commit the generated `drizzle/` files. CI fails if the schema and migrations disagree.
- `npm run db:seed` loads the demo patients into an empty database. `npm run db:studio` opens Drizzle Studio (needs `DATABASE_URL`).

In development the server skips the token revocation check and relaxes the CSP for Vite (inline scripts, HMR websockets).

# Verification results — 25 December 2026

Executed locally in medic-vault:

- npm run lint — PASS (TypeScript noEmit)
- npx drizzle-kit generate — PASS (schema matches migrations through 0006)
- npm test — PASS: 6 test files, 25 tests
- npm run build — PASS (Vite production bundle)

Integration tests use PGlite and HTTP requests through the actual Express application, with test-only identity headers gated behind NODE_ENV=test. No production auth bypass was introduced.

Demonstrated workflow: create a synthetic organization, confirm pending organizations cannot invite, simulate operator activation in test database, create an email-bound staff invitation, verify only token digest is stored, reject wrong recipient, preview institution/role, accept invitation twice with exactly one membership, reject staff administration, grant owner edit rights explicitly, persist an organization patient, grant staff view-only rights, allow patient read, reject patient create, revoke grant and immediately reject subsequent read. Separate test rejects outsider administration, revoked links and expired links.

Patient documents coverage (`server/documents.test.ts` and `src/app/PatientDocuments.smoke.test.tsx`): persists PDF/PNG bytes and metadata, deduplicates identical retries, increments file counts, audits uploads and downloads without logging filenames, enforces workspace/patient/membership/archive permissions on every call, rejects mismatched magic-byte signatures, unsupported types, path-like filenames and oversized files, withholds files when scanning or storage fails, cleans up stale pending rows, and verifies client validation, retry and read-only/archived states.

Other integration and UI coverage: missing/unverified identity, idempotent personal provisioning, personal record persistence, cross-account denial despite global super_admin label, stale-version conflict, archive and restore, duplicate personal record rejection, organization pending access denial, retired global endpoints and readiness. Component smoke coverage includes workspace identity/empty state, profile discovery, signed-out routing and shared dropdown fields (`DropdownField.smoke.test.tsx`).

These are automated integration and component tests, not a live-browser or real-Firebase acceptance test. Avatar persistence rules, real verification/reset delivery, live GCS bucket + ClamAV scanning, manual reviewer operations and live production/staging deployments have not been exercised against live services. No real institution or patient record was used.

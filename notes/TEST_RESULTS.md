# Verification results — 12 December 2026

Executed locally in medic-vault:

- npm run lint — PASS (TypeScript noEmit)
- npm test — PASS: 3 test files, 12 tests
- npm run build — PASS (Vite production bundle)

Integration tests use PGlite and HTTP requests through the actual Express application, with test-only identity headers gated behind NODE_ENV=test. No production auth bypass was introduced.

Demonstrated workflow: create a synthetic organization, confirm pending organizations cannot invite, simulate operator activation in test database, create an email-bound staff invitation, verify only token digest is stored, reject wrong recipient, preview institution/role, accept invitation twice with exactly one membership, reject staff administration, grant owner edit rights explicitly, persist an organization patient, grant staff view-only rights, allow patient read, reject patient create, revoke grant and immediately reject subsequent read. Separate test rejects outsider administration, revoked links and expired links.

Other integration coverage: missing/unverified identity, idempotent personal provisioning, personal record persistence, cross-account denial despite global super_admin label, stale-version conflict, archive and restore, duplicate personal record rejection, organization pending access denial, retired global endpoints and readiness. Application smoke coverage: workspace identity/empty state, profile discovery and signed-out routing.

These are automated integration and component tests, not a live-browser or real-Firebase acceptance test. Avatar persistence rules, real verification/reset delivery, manual reviewer operations and production deployment have not been exercised against live services. No real institution or patient record was used.

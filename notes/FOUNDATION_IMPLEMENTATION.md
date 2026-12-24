# Implemented product slice

Persisted personal and institution workspaces, verified-email gates, per-request membership authorization, explicit workspace context, personal self-record CRUD/archive/restore, institution patient registry with owner-controlled view/edit grants, version conflicts, search/sort/client pagination, organization contact and authority submission, recorded manual review status and corrections, restricted operator review CLI, membership roster, owner-only role/access changes, email-bound expiring invitations with manual link delivery, acceptance/decline/revocation, and scoped server activity.

Personal name and avatar persist through existing owner-only Firestore profiles. Avatar draft preview/save/cancel/remove re-encodes a bounded image; no account-global browser avatar store is used by mounted application chrome. Firestore remains profile authority during this increment.

Production setup still required: deploy migrations; publish firestore.rules; verify Firebase email/reset delivery; provision and staff platform review using notes/ORGANIZATION_OPERATIONS.md; adopt the institution-wide explicit grant model or adjust policy before clinical use. Organization approval and role grants are not legal/security accreditation. No email delivery is claimed for invitations or review decisions; administrators manually share invitation links and users check status in-app.

Patient records now support document uploads and downloads. See the README for file limits, local development and production storage and scanning requirements. Production setup and live verification remain outstanding.

Not implemented: evidence document uploads, ownership transfer/recovery tooling, member removal, join requests, department administration, full audit export/access history, public folders/external sharing, live Firebase integration or visual browser acceptance. Those remain visible in the product blueprint; their old demo actions are not mounted as successful workflows. Personal records for other people remain unavailable. No production deployment or real-data migration was performed.

Additive migrations quarantine legacy demo records. Migration 0005 replaces single-patient workspace uniqueness with a personal-only unique key and backfills existing personal rows. Institution workspaces can own multiple records. Existing global role does not grant data access; explicit record grants default to none.

See notes/TEST_RESULTS.md for concrete automated test results and their limits.

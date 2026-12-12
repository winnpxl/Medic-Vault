# Medic Vault product blueprint

Status: proposed architecture and release contract, grounded in repository inspection on 12 December 2026. This document specifies intended behavior; it does not certify that the current application implements it. Policy choices marked DECISION must be resolved before the affected capability accepts real data.

## 1. Product and users

Medic Vault lets a person keep records in a personal workspace and lets authorized members of a health institution manage institution-owned patient records. One identity can belong to multiple workspaces. Creating an organization never creates a second login or grants platform privileges. Organization membership never grants access to personal data.

Individual users manage their own workspace. Organization owners are accountable for institution setup and administration. Admins operate membership and settings within delegated limits. Staff use explicitly granted record capabilities. Platform reviewers assess institution identity and authority, without routine access to patient records.

Known requirements: individual and organization entry, manual verification, invitations, visible context, persisted patients, profile editing, accessible mobile use. Proposed defaults below are design recommendations, not approved medical-access or verification policy. Public sharing is future scope.

## 2. Current implementation: retain, replace, investigate

| Evidence | Actual behavior | Treatment |
| --- | --- | --- |
| src/app/router.tsx | Lazy routes, protected app shell, return destination, mobile-capable views | Retain shell and routing; add explicit onboarding and workspace routes |
| src/contexts/AuthContext.tsx | Firebase email/password, Google popup, password reset, Firestore user profile | Retain identity provider; add verification, recoverable provisioning, profile persistence |
| server/auth.ts | Firebase token validation; global role read from Firestore | Replace business authorization with database memberships; platform reviewer separate |
| firestore.rules | Self-create staff; own profile updates cannot change role | Preserve role protection; narrow writable fields as profile evolves |
| server/db/schema.ts | patients and audit_logs only; no workspace ownership | Add ownership model before any real-user rollout |
| server/index.ts | Authenticated GET /patients; role-gated GET /stats; no patient mutation routes | Add scoped CRUD; current read query is global, regardless of frontend hiding |
| src/hooks/usePatientData.ts | Queries enabled only for super_admin; mutations edit React Query cache | Replace with persisted mutations and workspace keys; existing edits disappear on reload |
| AddPatientModal.tsx | Extra details stored in unscoped localStorage; timestamp-derived ID; fixed clinical defaults | Replace with minimal validated server-owned record; remove unsupported HIPAA claim |
| SettingsView.tsx | Name/email save unconnected; avatar saved immediately in global localStorage | Replace with account-scoped persisted draft/save/cancel flow |
| server/repositories/patient-repository.ts | Total/admitted/ICU counts relabeled as access/review/alert metrics; shares estimated | Replace with honest counts or unavailable state, never simulated operational data |
| ActivityAuditView.tsx | Hardcoded audit entries including fabricated current-user actions | Replace with scoped persisted events; do not export examples as real audit history |
| pages.tsx public folders | localStorage and route state; not durable sharing | Defer and label future; no required onboarding dependency |
| SettingsView.tsx administration | Coming-soon member, department, audit and system sections | Build authorized screens or remove navigation until supported |
| server/index.ts startup | Demo seed unless explicitly disabled | Make synthetic data opt-in in isolated development only; never assign legacy rows to a real institution automatically |

Doctor/nurse labels in frontend roles conflict with backend super_admin/admin/staff. Profession is profile metadata, not authorization. Company-style registration language must become Hospital, clinic, or health institution. Existing patient cards, file counts, upload modals and notifications are not proof of durable records or delivery. Storage/download behavior, all landing claims, and deployment configuration need a separate implementation audit before release. Do not treat existing local medical data as migration-ready or upload it automatically.

## 3. Proposed sitemap

```text
Public
  /                         Product benefits; Get started and Sign in
  /product                  Personal and institution use explained
  /privacy /terms /help /contact   Published policies and support routes
Authentication
  /login /password-reset    Authenticate or recover account
  /get-started              Individual | Hospital, clinic, or health institution
  /register                 Person identity; intent preserved separately
  /verify-email             Resend, refresh verification, change account
  /onboarding/profile       Name and optional picture
  /onboarding/organization  Institution draft and authority declaration
  /invitations/:token       Organization and role review after authentication
  /workspaces               Select context; create organization; join entry
  /join                     Invitation entry; access requests in Phase 2
Application /app/w/:workspaceId
  /                         Workspace dashboard
  /patients                 Organization registry
  /records                  Personal records (eligibility policy pending)
  /patients/:id             Overview, records, files, history
  /files                    Workspace files; no independent sharing
  /activity                 Supported scoped history
  /departments              Organization only; Phase 2 administration
  /members /invitations     Authorized organization administration
  /organization             Organization details and verification status
  /organization/settings    Authorized settings and ownership recovery entry
Account /app/account
  /profile /security        Person-wide profile and session management
Future
  /public-folders /sharing  Not offered as active MVP functionality
```

Desktop: sidebar for dashboard, records/patients, files and activity; organization administration grouped separately. Persistent top workspace selector shows name, Personal/Organization, role and verification status. Account menu always exposes Profile, Security and Sign out. Mobile: dashboard, records, files and More in bottom navigation; workspace control remains at top. More contains activity, administration and account. Never put essential profile controls only in desktop navigation.

## 4. Shared interaction contract

Every screen below inherits these states: initial loads show labeled skeletons; loading regions use aria-busy; empty collections explain the next authorized action; errors preserve safe form values and offer retry; success follows committed server state only; disabled controls explain missing permission or prerequisite. Never display empty results when loading or fetching failed. Buttons prevent duplicate submits; APIs enforce idempotency and uniqueness as well.

Every form uses visible associated labels, required/optional text, inline errors through aria-describedby, an error summary focused after failure, visible keyboard focus and live status announcements. Dialogs trap and restore focus, have an accessible title and close button, and support Escape when safe. Touch targets are at least 44 CSS pixels; use one-column forms on narrow screens and cards instead of forced wide tables. Do not rely on color alone.

Back preserves non-sensitive draft fields within the flow. Never retain passwords in storage. Cancel restores committed values and does not upload or save. Dirty navigation offers discard or stay inside the application, not conversational approval. Save retains values after error and retries safely. High-impact confirmations name the workspace and target, explain consequences, and focus the safer action. Session expiry clears protected caches, preserves only a safe internal return destination, and explains how to sign in again. Workspace change invalidates/cancels outstanding queries; keys contain user ID AND workspace ID. No medical data in browser localStorage.

## 5. End-to-end journeys

Each numbered step states screen, fields/decision, actions, validation and resulting state. The shared interaction contract applies at every step.

### First visit and individual registration

1. Landing/product: no fields. Choose personal use or institution use. Primary Get started; secondary Sign in, Join an organization and product explanation. Both account types describe ownership before submission. Result: explicit account-intent selection; never infer institution intent from email domain.
2. Get started: choose Individual or Hospital, clinic, or health institution. Primary Continue; secondary Sign in or invitation entry. Require a selection. Result: intent retained through authentication, including identity-provider redirects; this is not a role assignment.
3. Registration: required display name, email and password; confirmation or password visibility control. Primary Create account; secondary Google (only when configured), Sign in and Back. Trim name; validate email; enforce configured Firebase password policy without inventing a legal requirement. Duplicate email offers existing sign-in/reset without creating a second identity. Link actual terms/privacy; separate optional marketing from service acknowledgement. Collect no medical facts. Result: authenticated identity, idempotent profile provisioning, verification pending.
4. Verify email: show masked destination; primary I have verified my email, secondary Resend and Sign out/change account. Refresh Firebase user and force token refresh; server checks verified email for protected onboarding. Resend is rate-limited. Expired verification offers a new message; failures offer retry. Result: verified identity, not verified institution. Google email status follows provider token, not a client assertion.
5. Profile setup: required name, optional avatar. Primary Save and continue; secondary Skip picture and Back. Avatar rules follow the picture journey. Result: persisted profile and exactly one personal workspace created transactionally. Retry provisioning without duplicate workspace if auth succeeded but API failed.
6. Personal dashboard: show Personal workspace and actual available counts; primary Open my records, secondary Join organization or Create organization in workspace selector. Record eligibility remains disabled until the personal-record policy is resolved. No assumption of institutional affiliation. Result: usable personal context, independent from later memberships.

### Organization setup and manual verification

1. Organization entry: signed-in verified person sees This is your account; next you are creating an institution workspace. No new password. Primary Set up organization; secondary Use personal workspace. Result: organization draft with creator recorded, not an activated institution.
2. Institution details: required name, institution type, country and locality, organization contact email, applicant job/relationship and authority declaration; optional website, address and phone as policy requires. Primary Save and continue; secondary Save draft or Back. Validate formats, bounded lengths and duplicate institution suggestions without exposing hidden organizations. Result: persisted draft; authority self-declaration remains unverified.
3. Evidence: render versioned configurable requirements with reason, accepted formats, limits and retention notice. Primary Submit for review; secondary Save draft or Edit details. Collect minimum institution/authority evidence; no patient documents or blanket personal-ID demand. Server checks required evidence and upload readiness. Result: immutable submission version and pending review, with receipt/time; no instant verification claim.
4. Status screen: pending owner can edit their personal profile, view submission and respond to reviewer requests; proposed default blocks institution patient data and member activation until approval. Primary View submission; secondary Use personal workspace or Contact support. Announce how in-app status and transactional email report changes; never promise an unsupported review SLA. Result: pending remains pending until recorded reviewer decision.
5. Operator review process (no fictional platform UI): named authorized operator retrieves evidence through restricted tooling, checks organization contact and applicant authority against configured policy, records reviewer ID, timestamp, reason and policy version, and queues outcome delivery. Reviewer has no patient access. Additional information creates needs_information with specific required corrections; owner edits a new version and resubmits. Pending becomes approved only in a transaction that activates workspace and owner membership. Approval is identity review, not accreditation or security certification.
6. Rejected: show safe reason and missing requirements; primary Correct and resubmit when eligible, secondary Appeal/contact support and Personal workspace. Preserve submission history and appeal reference. Suspended institution is a distinct operational status with reason/support route; reject new institution reads/writes according to incident policy. No silent reassignment of owner or records.
7. Ownership: initial owner remains accountable creator while pending and sole active owner after approval. Transfer requires reauthentication, existing verified active successor, explicit acceptance and atomic transfer so there is always exactly one owner. Recovery for a lost owner is documented operator review with independently checked authority, audit trail and notice; an email-domain match never transfers ownership automatically. DECISION: evidence, reviewers, retention, SLA and appeal process.

### Membership by invitation

1. Owner/admin opens Members in active organization; required invite email and permitted role (staff default). Primary Send invitation; secondary Cancel. Backend verifies membership and invite authority, rejects duplicate active membership, reuses or supersedes pending invites safely. Owner cannot be created by invitation. Result: persisted pending invitation with delivery status; email failure shows Retry delivery without claiming sent.
2. Recipient opens opaque expiring link; unauthenticated screen asks Sign in/Create account and preserves invitation destination. Do not expose sensitive organization details before token validation. Primary Continue; secondary Back. Result: signed-in verified email matching invitation; wrong account offers Switch account, not email reassignment.
3. Review screen shows organization name, inviter, offered role and capabilities before acceptance. Primary Accept invitation; secondary Decline. Server checks token digest, email, expiry, organization activation and membership in one transaction. Result: accepted membership and organization context; decline records declined without membership. Repeat accept is idempotent and existing member can Open workspace.
4. Expired/revoked/invalid link: no acceptance; primary Request replacement via known inviter/support, secondary Workspaces. Inviter can revoke or resend (new token invalidates old). Invitations list shows pending, accepted, declined, expired, revoked and delivery failure separately. Never expose token in logs or persist plaintext token.

### Request to join (Phase 2)

1. Join screen accepts exact organization code or verified invite route; organization search only if directory visibility is approved. Primary Find organization; secondary Invitation entry or Cancel. No matching organization does not reveal private directory entries.
2. Confirm organization identity; optional short work-related message and required request action. Primary Request access; secondary Back. Reject duplicate pending requests and existing membership; rate-limit abuse. Result: pending with no patient access.
3. Admin request list shows requester verified email and reason. Primary Approve with explicit allowed role; secondary Reject with safe reason. Transaction creates membership only for active organization and authorized actor. Requester sees approved/rejected/pending; rejection offers support or policy-governed resubmission. Never auto-approve based on email suffix.

### Returning sign-in

1. Login: email/password or configured Google; primary Sign in, secondary Reset password/Create account. Generic authentication failures, pending indicator and retry. Reset takes valid email and returns non-enumerating confirmation; reset link expiry routes to fresh request.
2. After token verification and profile/workspace load, honor a safe internal requested destination only after checking membership. Otherwise use last-used accessible workspace, select sole accessible workspace, or show picker for multiple contexts. Preference is per user; URL context is never authorization. Organization onboarding resumes its actual status; profile provisioning failures offer retry/sign out.
3. Pending/needs-information/rejected organization opens status, not patient dashboard. Suspended/deleted/revoked membership shows unavailable with Personal workspace, Workspaces and Support actions. Clear stale workspace preference and caches. A missing patient offers registry return without leaking another workspace record. Sign out clears user/workspace queries and sensitive drafts; sign-in on a shared device cannot show prior account data.

### Patient creation and management

1. Registry/personal records: header displays workspace name and type. Search name/record ID, filter status/department (institution only), sort name or updated time with stable ID tie-break, paginate on server (proposed 25 per page). Reset page on filter change. No matches offers Clear filters; no records offers authorized Add action; failures show Retry instead of zero counts.
2. Add form: sticky summary Creating in [workspace]. Organization records belong to the institution; optional department must belong to same workspace. Required display name; proposed optional birth date, internal reference and contact details only when justified. Date cannot be future; unknown date remains unknown (never default age, sex, blood group or diagnosis). Server creates UUID and timestamps. Personal form must explicitly say My record; managing someone else remains unavailable pending consent/authority policy. Primary Review; secondary Cancel/back. No medical fields during account registration.
3. Duplicate check: same-workspace candidates only using reference and appropriate identity fields. Primary Open existing or Continue with reason where policy permits; secondary Edit. Do not hard-block distinct people solely for matching names. Recheck unique internal references on commit. Result: review summary with workspace and record owner, never global duplicate disclosure.
4. Save: primary Create record; secondary Edit/Cancel. Server checks active workspace, role/capability, membership and policy; rejects tampered workspace/department. Transaction persists patient and event. Result: success with record link and updated list/count after reload; network failure retains draft; idempotency prevents duplicate retry.
5. Detail/edit: fetch detail by ID AND workspace, not current paginated list. Primary Edit for authorized users; secondary Files, History and Back. Validate fields and version on save; conflicting edits offer Reload and reapply rather than overwrite silently. Explain access as configured organization capabilities or personal owner. Institution admin status alone must not silently confer clinical access under an unapproved policy.
6. Archive: confirm target/workspace and removal from active lists; primary Archive, secondary Cancel. Persist archived_at/by and reason; success offers Restore for authorized role and Archived filter. Archived files remain protected. Unarchive records an event. Staff default cannot archive unless granted.
7. Permanent deletion is not a normal MVP button. Pending retention/deletion policy, show support route without promising deletion. When introduced, require authorized reauthentication, explicit record identifier, impact summary, retention/legal-hold check and separate purge workflow; never claim archive deleted underlying data. Ownership cannot be changed by editing workspace_id; transfer/merge is future controlled migration.

### Files and daily use

1. Record Files tab shows real metadata or No files yet. Choose file and category; primary Upload, secondary Cancel. Enforce configurable allowed MIME signatures, size, quota and same-workspace patient association on server. Staged upload reports progress and retry/cancel; rejected files show actionable per-file errors.
2. Upload writes private object to quarantine, verifies scan/status, then commits metadata; failed finalization is not a usable file and orphan cleanup is scheduled. Review-ready file shows uploader/date/size and authorized preview/download. Metadata alone is not upload success. Signed download authorization is checked per request; expiring URL errors offer regenerate. No public buckets or cross-workspace attachments.
3. Dashboard uses counts such as active patients and actual stored files, with scope and last refresh; operational review/share/alert measures appear only if backed by corresponding event data. Activity comes from persisted scoped events with actor and timestamp; notifications only show real delivery/read state. Phase 1 may omit unsupported notifications and advanced file organization rather than publish fake activity.

### Profile picture and personal account

1. Account menu > Profile: fetch persisted name, immutable verified email display and avatar. Primary Edit/Save; secondary Security and Back. Show profile load retry instead of editable blank data. Organization role is context metadata, never editable profile permission.
2. Select picture using keyboard-accessible file input: proposed JPEG/PNG/WebP, maximum 2 MB and bounded decoded dimensions, enforced on server as well as client. Display local preview and Pending save; decode/read failures announce Choose another image. Do not save on selection. Primary Save changes; secondary Cancel, Change and Remove picture. Cancel revokes object URL and restores committed profile. Remove is a draft until saved.
3. Save validates trimmed name and image; upload to account-scoped private storage, strip unnecessary metadata/re-encode, then commit avatar pointer/name. Buttons show Saving and prevent duplicate submissions. Failure retains draft and old committed image, with retry; no success toast. Successful commit refreshes account context and avatar in all navigation, announces Saved and schedules old-image cleanup. Reload/another device sees same result. Save no-image uses name-only transaction; remove commits null pointer before deleting old object.
4. Email change is separate security flow with reauthentication and verification of new address; failed change keeps old address. Password reset/security actions use Firebase-supported operations. Account deletion must account for organization ownership and retained institutional records; never promise delete all data from a generic button.

## 6. Proposed data and ownership model

Firebase owns authentication credentials and verified-email claims. PostgreSQL owns application identity, workspaces and authorization. Firestore is transitional profile storage only; choose one profile authority during migration and remove dual writes. Private object storage owns file bytes. IDs are opaque UUIDs; Firebase uid is unique external identity. All tables have server timestamps; mutable records have optimistic version counters.

| Entity | Core fields and constraints | Relationship/ownership |
| --- | --- | --- |
| users | id, firebase_uid unique, display_name, email snapshot, avatar_file_id nullable, onboarding_status | Person; email verification trusted from token, not writable snapshot |
| workspaces | id, kind personal/organization, display_name, state, personal_owner_id nullable | Exactly one personal workspace per user; personal owner only for personal kind |
| organizations | id, workspace_id unique, name, institution_type, country, locality, contact_email, website, status, owner_user_id | Exactly one organization per organization workspace; one accountable owner |
| memberships | id, workspace_id, user_id, role owner/admin/staff, status invited/active/suspended/removed, capabilities | Unique workspace/user; personal access follows owner; role is never global |
| invitations | id, workspace_id, normalized_email, role, token_digest unique, expires_at, invited_by, status, delivery_status, accepted_by/at | Organization only; one valid pending invitation per email/workspace; token consumption atomic |
| join_requests | id, workspace_id, user_id, message, status, decided_by/at, safe_reason | Unique pending request per person/workspace; Phase 2 |
| verification_submissions | id, organization_id, version, policy_version, details_snapshot, authority_statement, status, submitted_by/at | Immutable submitted versions; only latest accepted decision activates org |
| verification_evidence | id, submission_id, private_object_key, MIME, size, retention_until | Restricted to applicant/reviewer; never in patient file list |
| verification_decisions | id, submission_id, reviewer_id, outcome, internal_reason, applicant_reason, decided_at | Append-only; reviewers separate from organization roles |
| departments | id, workspace_id, name, archived_at | Organization only; unique active name within workspace |
| patients | id, workspace_id, display_name, birth_date nullable, internal_reference nullable, subject_user_id nullable, relationship_kind, department_id nullable, archived_at/by, created_by, version | Immutable workspace owner; personal relationships require approved policy; internal reference scoped unique |
| clinical_records | id, workspace_id, patient_id, type, content/version, created_by, archived_at | Clinical data separate from registration and minimal identity; defer richer clinical schema |
| files | id, workspace_id nullable, owner_user_id nullable, patient_id nullable, private_object_key, original_name, MIME, bytes, checksum, scan_state, status, uploaded_by | Explicit exclusive scope: account avatar OR workspace file; patient must share workspace; only ready objects downloadable |
| audit_events | id, workspace_id nullable, actor_user_id, action, resource_type/id, outcome, created_at, safe_metadata | Server append-only; no medical content or invitation tokens in metadata |
| outbox | id, event_type, aggregate_id, delivery_state, attempt_count, next_attempt_at | Transactional invitation/review notification retry; no false sent state |
| user_preferences | user_id, last_workspace_id | Preference only, always reauthorize |

Enforce same-workspace relationships using composite foreign keys for department/patient/file and uniqueness constraints, not only UI validation. Organization creation transaction creates workspace, organization draft and pending owner designation; approval atomically activates membership. Invitation acceptance locks/checks status and adds membership once. Demoting/removing owner is rejected except atomic transfer. Business writes and audit/outbox commit together. Files use staged object finalization and compensating cleanup because database and storage cannot share a transaction.

API proposal: GET /api/me and /api/workspaces; POST /api/organizations; GET/PATCH /api/workspaces/:wid/organization; POST verification submissions; GET verification status; GET/POST memberships/invitations; POST invitation resolve/accept/decline; GET/POST /api/workspaces/:wid/patients; GET/PATCH patient detail; POST archive/restore; staged file upload/finalize/download; PATCH /api/me/profile. Requests derive actor from Firebase token and authorize wid from database membership on every request. Reviewer operations run separately under operator credentials. Do not keep legacy global endpoints as a bypass. Server ignores client-supplied role/owner and rejects extra protected fields.

## 7. Proposed permissions (requires clinical-access policy approval)

Legend: Own = own personal workspace only; C = explicit clinical capability, not automatic administrative privilege; Org = active organization only; No = denied. Pending/suspended organization overrides grants. Reviewer is an independently provisioned platform privilege, not super_admin from self-registration.

| Action | Platform reviewer | Owner | Admin | Staff | Individual |
| --- | --- | --- | --- | --- | --- |
| View/create/edit patients | No | C | C | C, default denied until granted | Own, eligibility policy |
| Upload/view patient files | No | C | C | C | Own eligible records |
| Archive/restore patient | No | C + archive grant | C + archive grant | No by default | Own, retention policy |
| Permanent purge | No | No MVP | No MVP | No | No MVP |
| Invite staff / revoke invite | No | Org | Org | No | No |
| Grant admin / change roles | No | Org, cannot bypass clinical policy | Staff grants only if delegated; no admin elevation | No | No |
| Remove membership | No | Org except last owner | Staff only if delegated | Leave self subject to duties | No |
| Organization settings/departments | No | Org | Delegated Org | No | No |
| Submit verification | No | Own organization draft | Delegated by owner if policy permits | No | Create own org draft |
| Review evidence and decide | Assigned operator only | Own submission read | Delegated submission read | No | No |
| Transfer ownership | Audited recovery only | Reauth + successor acceptance | No | No | No |
| Edit own profile / avatar | Own | Own | Own | Own | Own |
| View activity | Review operations only | Org admin events; clinical events per grant | Delegated admin scope | Own relevant events only | Own |

Least privilege: invite default staff receives no medical access until an approved grant policy exists. Clinical roles/capabilities may be bundled later; titles doctor/nurse never grant access by themselves. Personal ownership does not become institution membership. Platform reviewers never browse patients to assess verification.

## 8. Screen inventory and state-specific requirements

All screens inherit initial/loading/success/empty/error/disabled, validation, back/cancel and accessibility behavior in section 4. Rows below specify additional states; no inactive button should masquerade as a connected operation.

| Screen | Purpose / primary action | Secondary actions | Distinct states |
| --- | --- | --- | --- |
| Landing/product | Explain two uses / Get started | Sign in, join, help | Auth restore pending; product content available without login |
| Account selection | Explicit intent / Continue | Back, Sign in | Selection required; institution description in plain language |
| Register/login | Person identity / Create account or Sign in | Provider, reset, switch mode | Duplicate identity, provider unavailable, invalid credentials |
| Reset/confirmation | Recovery / Send reset or resend | Back to login | Non-enumerating sent state; expired link; throttled |
| Verify email | Confirm identity / Refresh status | Resend, switch account | Unverified, expired, sent, verified; protected onboarding disabled |
| Profile onboarding | Minimal person setup / Continue | Skip avatar, Back | Provisioning failed/retry; no duplicate workspace |
| Workspace picker | Choose data owner / Open | Create organization, join, account | No organization memberships; last workspace unavailable |
| Organization setup | Capture institution / Continue or Submit | Draft, edit, personal context | Draft, validation, duplicate suggestion, incomplete evidence |
| Verification status | Explain review / Respond when requested | Submission, appeal/support, personal workspace | Pending, needs information, approved, rejected, suspended |
| Invitation review | Explain organization and role / Accept | Decline, switch account | Wrong email, invalid, expired, revoked, already accepted |
| Join requests | Request membership / Request | Cancel, invite entry | Pending, approved, rejected, duplicate; Phase 2 |
| Dashboard | Actual workspace status / Open records | Add authorized record | No data, partial metric failure, unavailable metrics never shown as zero |
| Registry/records | Locate workspace records / Add | Filters, sorting, archived view | No records versus no matches; failed fetch; pagination bounds |
| Patient create/review | Confirm ownership / Create | Edit, cancel, existing match | Duplicate warning, saving, forbidden, stale context |
| Patient detail/edit | Maintain record / Edit or Save | Back, files/history, archive | Not found, archived, conflict, permission revoked |
| Files/upload | Store and retrieve files / Upload | Preview/download, retry, cancel | Empty, progress, quarantine, rejected, finalize failure, expired download |
| Members/invitations | Manage authorized membership / Invite | Resend, revoke, role action | Empty, delivery error, expired, owner protection, forbidden |
| Departments | Organize institution / Create (Phase 2) | Edit/archive | Name conflict; referenced records; cannot assign cross-workspace |
| Activity | Explain real events / Filter | Clear filters; export only if authorized | No events versus fetch error; denied scope; no synthetic entries |
| Organization profile | Maintain institution / Save | Verification, cancel | Dirty, saving, re-review required for identity changes |
| Account profile | Maintain person / Save | Cancel, change/remove avatar | Preview unsaved, upload failed, saved, unchanged disabled |
| Security | Supported credential recovery / Reset | Sign out, account help | Reauth required; no pretend 2FA switch |
| Unavailable/not found | Recover safely / Workspaces or registry | Help, personal context | Missing membership/org/record; no cross-tenant disclosure |
| Public folders | Future description only | Return to workspace | Not active; no creation/sharing success messages |

## 9. Prioritized delivery backlog and release gates

### Phase 1: small usable release

| Priority / work item | Dependencies | Acceptance criteria |
| --- | --- | --- |
| P0 Policy configuration and clinical scope | Owner decisions below | Versioned verification/access/personal-record policy; unresolved clinical permissions deny use rather than invent policy |
| P0 Ownership schema and legacy quarantine | Policy/config and migration review | Migrations tested in Postgres and PGlite; legacy seed rows isolated, no default organization assignment; production synthetic seed disabled |
| P0 Identity provisioning and verification | Firebase configuration, schema | Email and supported provider sign-in, reset, verified identity gates; interrupted provisioning retries once; no self-granted organization/platform role |
| P0 Scoped authorization service | Membership schema | Every read/write/file checks workspace and capability; negative cross-workspace tests and revoked/suspended-member tests pass; global endpoints removed or scoped |
| P0 Account choice and onboarding | Identity, schema | Both intents explained before signup; each verified identity gets one personal workspace; organization creator resumes persisted draft/status |
| P0 Organization/manual review operations | Policy, operator identity, evidence storage | Versioned evidence, receipt, needs-information and rejection recovery; approval audit activates accountable owner; no instant verification claim |
| P0 Workspace shell and routing | Scoped authorization | Name/type/role visible desktop/mobile; deep links checked; last workspace restored safely; cache cancellation prevents stale cross-context data |
| P0 Invitation send/accept | Active org, memberships, email outbox | Token hashed/expiring/email-bound; accept/decline idempotent; duplicate/expired/revoked/delivery-failure states; reload retains membership |
| P0 Patient CRUD and archival | Ownership, clinical/personal policy | Minimal persisted fields, duplicates, scoped departments, detail endpoint, optimistic version; reload/device persistence; archive/restore audited; no misleading local success |
| P0 Personal profile/avatar | Profile authority decision, private storage | Draft preview/save/cancel/remove; server type/size validation; failed upload preserves old picture; all account UI refreshes; survives sign-out/in |
| P0 Honest dashboard and unsupported-feature removal | Real scoped queries | Counts have real definitions; no estimated shares, sample audit or fake badges; public folders explicitly deferred; unavailable actions absent |
| P0 Session/error/accessibility verification | All above | Sign-out/expiry clear protected caches; form error recovery; keyboard and mobile walkthroughs; no dead ends or raw provider-error-only UX |
| P1 Basic record file lifecycle | Private storage + upload policy | Private staged upload/finalize/download with authorization, per-file retry and orphan cleanup; otherwise withhold file feature explicitly |

Release gate: fresh individual and institution-owner/member journeys pass end to end with persisted state after reload and new sign-in; real clinical use waits on approved scope; isolated workspace access tests, invite replay/expiry tests, avatar rollback tests and patient conflict tests pass. Migration/backup restoration is rehearsed on nonproduction data, real review and invitation delivery paths are staffed/configured, and unsupported legal/security claims are removed. Unit tests alone and successful frontend build are insufficient.

### Phase 2: organization operations

Dependencies: stable Phase 1 identities, tenancy and membership; approved staff record-access and department policy. Add join requests with directory privacy, delegated role/capability bundles, department create/archive, comprehensive admin settings, audited ownership transfer/recovery, scoped event filtering/export and real notifications. Add richer file organization only after private storage lifecycle is reliable. Acceptance: last-owner protection, race-safe approval/revocation, non-escalating role management, cross-department constraints and server-backed activity are covered by integration tests. Move on only when policy changes and suspension/recovery have operational owners.

### Future: public folders and external sharing

Dependencies: stable record ownership, private file permissions, access logging, agreed consent/legal basis and revocation/retention policy. Separately design recipient identity, explicit scope, link expiry, revocation, download limits, audit visibility and abuse handling. Public in a feature name must not imply anonymous access by default. No MVP registration or patient task depends on this capability.

## 10. Product-owner decisions and assumptions

Do not ask these as blocking conversation questions during implementation: record them and implement only unambiguous safe foundations. Resolve each before enabling its affected real-data behavior.

| Decision | Proposed treatment until resolved | Affected release gate |
| --- | --- | --- |
| Are individuals patients only, or can they manage dependants/others? What authority/consent is needed? | Personal workspace/profile available; do not enable another-person medical records | Personal record creation |
| Which institution roles can see/edit which records; is access institution-wide, department or care-team based? | Explicit capability boundary; no clinical access merely from admin title | Any institution clinical use |
| What evidence proves institution identity and applicant authority by institution/location? | Versioned configurable manual-review requirements; never collect unsupported sensitive evidence | Review submission/approval |
| Who reviews, how quickly, how are outcomes delivered, and what appeal/recovery path is staffed? | Define operational owner and delivery retry; no fabricated SLA or reviewer UI | Institution activation |
| What may pending organizations do? | Proposed setup/status only; no patient data or active staff | Owner onboarding behavior |
| What are retention, deletion, legal-hold and avatar/evidence cleanup policies? | Archive with restore; withhold permanent purge | Deletion and storage operations |
| What are file limits, scanning service, storage jurisdiction and quota? | Configuration and private staged uploads; disable unsupported uploads | File launch |
| Is an organization directory public/searchable and who can approve join requests? | Exact invite/code only; directory postponed | Phase 2 requests |
| Should there be one owner or multiple, and what is emergency recovery authority? | One accountable owner with audited recovery proposal | Transfer and recovery |
| Is PostgreSQL or Firestore the profile authority during transition? | Recommend PostgreSQL business profile; migrate deliberately, never indefinite dual source | Profile persistence migration |
| What countries/ages are supported, and which policy notices are actually adopted? | No certification/accreditation promises; publish only reviewed actual policies | Public launch |

Risks: current global patient query is a tenancy blocker even though normal UI queries are disabled; global roles cannot model multiple institutions; localStorage medical details and avatars leak across browser accounts; cache-only mutations misrepresent persistence; fabricated activity/metrics undermine trust; existing extensive patient fields collect more than required; Firebase creation can succeed before profile write; runtime role cache permits stale business grants; database/object-store partial failures require explicit recovery; demo data must never enter institution records; review operations and email delivery are real dependencies, not UI states. Existing unknown configuration is not evidence of enabled storage, email verification, delivery or compliance. No real patient migration, deployment or policy approval is implied by this blueprint.

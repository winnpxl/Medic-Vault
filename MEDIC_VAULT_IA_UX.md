# Medic Vault — Information architecture and UX flows

**Living product reference · v1.3 · 28 December 2026**\
**Audience** — Product, design, engineering and Codex sessions working on Medic Vault.\
**Repository location** — `MEDIC_VAULT_IA_UX.md`. All source paths below start at the repository root.

> **Product promise**\
> A patient can take a trusted record to the next provider. The doctor can act on it. The institution can tell who is responsible for the next step.

## 01 · Start here

**Current checkpoint** — S1 is merged. The local S2 demo supports two-step patient connections and doctor eligibility checks across practices. Neither grants chart or file access. Credential review and clinical work remain open.

**First outcome to prove** — A patient shares one selected report with a named doctor at a clinic. The doctor reviews it, records a next step and sends it back. The patient can see the response. The clinic can find unresolved cases without opening every chart.

**Recommended next build** — Continue D01 with a synthetic credential submission and independent review. Keep live clinical actions disabled pending policy review. See [the current handoff](#restart).

| When you need to… | Go to |
|---|---|
| Resume after losing context | [Checkpoint and restart prompt](#restart) |
| Check whether something already works | [Baseline](#baseline) |
| Decide who can see or change something | [Identity and boundaries](#identity) |
| Place a screen or link | [Navigation and routes](#nav) |
| Design a particular journey | [Patient](#patient) · [Doctor](#doctor) · [Institution](#institution) |
| Connect the three experiences | [Shared workflows](#shared) |
| Handle incomplete, failed or disputed actions | [States and recovery](#states) |
| Choose the next release and prove it works | [Build sequence](#build) · [Acceptance scenarios](#tests) |

**How to read this guide.** Section 02 describes observed code. Sections 03–10 describe proposed behaviour unless marked **Current**. Real-data release requires separate approval. Keep the journey IDs stable when screen names change. Record decisions and evidence in section 11.

<a id="baseline"></a>
## 02 · What exists today

GitHub `main` at `afd6dac` contains the sign-in and S1 work from PR #21. The checkout still points at `a8d8151` with those edits in the working tree. The S2 demo is local. All tests used synthetic data.

| Surface | Current behaviour | Missing transition |
|---|---|---|
| Entry | `/`, `/signup`, `/login`. Protected destinations return through authentication. Email verification gates workspace access. | Professional entry is demo-only. Credential intake and review remain open. |
| Workspace | `/app` opens Overview under the selected workspace, falling back to Personal. The switcher provides setup, join and profile actions. | A deep link needs an unambiguous workspace and safe switching. |
| Personal | `/app/patients` opens **My record**. Users can create, edit, archive and restore one self-record and browse its uploaded documents. | Clinical events, live provider connections, dependents and sharing. |
| Connections · local demo | An editor invites a verified account from a clinic chart. In Personal, `/app/providers` shows the clinic and lets the patient preview, request help, decline or confirm. The editor attests to a separate identity check before linking. Either party can disconnect. | Live identity evidence, approved reviewer roles, invitation delivery and assisted review operations. |
| Professional · local demo | The workspace switcher opens `/app/professional`. The doctor sees their credential status, practice membership and assignment status, can check one demo record ID and return to Personal. | Synthetic statuses are preloaded. Submission, independent approval, assignment management, Today and coverage are pending. |
| Institution | `/app/patients` opens **Patient registry**. Each record link opens `/app/patients/:patientId`. Back and direct visits recheck the patient in the selected workspace. A mismatch gives a safe return. | Care-team assignment, encounters, orders, review queues and referrals. |
| Documents | **Timeline** groups uploads by month, newest first. **Documents** sorts by filename. Both search the same authorised metadata and support permitted downloads. Active editable records accept PDF, JPEG and PNG up to 4 MiB when storage is enabled. | Production storage is disabled. The upload date and uploader do not establish an event date, issuer or review status. |
| Administration | `/app/organization` opens review or members for an institution. `/app/join` handles invitations. Account setup is a switcher action. | Professional credentialing, member removal, ownership recovery and department administration. |
| Activity and account | `/app/activity` has scoped events with server-side role checks. `/app/settings` edits the account profile. | A complete clinical access history and patient-facing sharing controls. |
| Reserved routes | `/app/departments`, `/app/folders` and their detail screens render future-area messages. | Replace only when the underlying capability works. Never expose clinical files publicly by default. |

**Current authorisation** — An active organisation membership has an administrative role (`owner`, `admin`, `staff`) and a separate institution-wide record grant (`none`, `view`, `edit`). The owner controls record grants, including their own. Clinical access defaults to none. Membership alone cannot open a chart. This broad grant model needs refinement before introducing case-specific work.

**Where to check a claim**

| Question | Inspect first |
|---|---|
| Which screens are actually reachable? | `src/app/router.tsx`, `src/app/pages.tsx`, `src/app/WorkspaceGate.tsx`, `src/app/AppLayout.tsx` |
| What does the user do with a chart or file? | `src/app/WorkspaceRecords.tsx`, `src/app/PatientDocuments.tsx`, `src/app/DocumentHistory.tsx`, `src/app/WorkspaceActivity.tsx` |
| Who can administer an institution or access records? | `src/app/OrganizationConsole.tsx`, `server/workspaces.ts`, `server/recordAccess.ts`, `server/review-organization.ts` |
| How does the P03 demo work? | `server/connections.ts`, `src/app/Connections.tsx`, `shared/connections.ts`, `server/connections.test.ts`, `src/app/Connections.smoke.test.tsx` |
| How does the D01 check work? | `server/professional.ts`, `shared/professional.ts`, `src/app/ProfessionalPage.tsx`, `server/professional.test.ts`, `src/app/ProfessionalPage.smoke.test.tsx` |
| What is persisted? | `server/db/schema.ts`, `drizzle/`, `server/documents.ts`, `server/documentStorage.ts`, `src/api/workspaces.ts` |
| What has been tested? | `notes/TEST_RESULTS.md`, `server/index.test.ts`, `server/documents.test.ts`, `src/app/PatientDocuments.smoke.test.tsx`, `src/App.smoke.test.tsx` |
| Which prior decisions matter? | `notes/FOUNDATION_IMPLEMENTATION.md`, `notes/ORGANIZATION_OPERATIONS.md`, `notes/PRODUCT_BLUEPRINT.md`, `notes/design-dna.md` |

Older roadmap descriptions, landing copy and unmounted components may describe different functionality. Check the mounted screen, server permission and stored data together. If they disagree, document the discrepancy before changing the checkpoint.

<a id="identity"></a>
## 03 · One account, three experiences

A doctor who is also a patient and works at two hospitals signs in once. The switcher could show **Personal · Amaka**, **Doctor · Clinic A**, **Doctor · Hospital B** and **Administration · Clinic A** if entitled. The active context stays visible on every detail screen and confirmation.

| Concept | Meaning and design consequence |
|---|---|
| Account | The person signing in. Profile, sign-in methods and security belong here. A profile edit cannot change a signed report. |
| Patient | The person receiving care. An institution may register someone who has no account. A dependent can be the patient while a caregiver is the actor. |
| Personal record | An individual’s own collection, including self-reported data and authorised copies or references from providers. |
| Institution chart | A local clinical record maintained by that institution. The same patient may have a different chart at every clinic. |
| Professional profile | Verified practitioner identity and credential status. A professional profile alone grants no patient access. |
| Doctor workspace | A clinical view of one authorised practice at a time. Start with a view inside an active institution. Offer independent practices only after governance is defined. |
| Connection | A reviewed association between a patient and a provider chart. Linking two identities does not automatically share either history. |
| Share | A separate grant specifying subject, selected versions, recipient, context, allowed actions, purpose and expiry. |
| Task | Work assigned to a named person or covered queue, with a due time, status and outcome. A notification points to a task. |

### Rules for every screen

1. **Show the actor, workplace and patient.** Repeat the recipient and patient on a consequential action. When acting for someone else, display “Managing care for …” persistently.
2. **Identifiers locate records.** A Medic Vault ID or QR code cannot unlock a chart. Never automatically merge two records by name, phone number, age or ID alone.
3. **Keep the original.** Show author, issuer, event date, upload date, version and review status when available. An uploaded scan stays patient-provided after a doctor reads it. Corrections supersede prior versions visibly.
4. **Check access for each action.** Validate active membership, scope, relevant capability and current grant on the server. A shared report does not open the rest of the source workspace. Scope lists, search, downloads and notifications too.
5. **Separate patient choice from provider duties.** Ending a share blocks future access under that grant. Explain the limits for copies already delivered and records providers are required to retain. Review applicable policy before release.
6. **Keep care moving.** Receipt, opening, clinical review, communicating a plan and completing follow-up are different events. Each unresolved action must have an owner.

<a id="nav"></a>
## 04 · Navigation and page structure

### Entry and switching

```text
Public home
├── Sign in / Create account → Verify email → Resume intended destination
├── Manage my health → Personal setup
├── Practise as a doctor → Professional verification → Choose practice
├── Set up an institution → Institution review → Organisation setup
└── Accept invitation → Verify recipient → Review organisation and role
```

Entry choices express intent. A returning user can add another context without registering again. After sign-in, resolve the intended destination, check access, then show the correct workspace. If unavailable, show a safe explanation and a switcher. Never silently open a different patient's chart.

### Target navigation

| Area | First screen | Primary navigation in order | Secondary destinations |
|---|---|---|---|
| Personal | **Home** — next step, new results, pending requests | Home · My health · Share & access · Care · More | Family, health card, connected providers, reminders, preferences |
| Doctor | **Today** — review queue, appointments, overdue follow-ups | Today · Patients · Inbox · Referrals · More | Schedule, signed work, professional profile, practice settings |
| Institution | **Overview** — work by team, unassigned items, setup status | Overview · Patients · Work queues · Team · More | Departments, branches, reports, access activity, organisation settings |

**Shared controls** — Current context, workspace switcher, scoped search, notifications, account security, help and sign out. Keep account settings distinct from institution settings. On mobile use the first four destinations and **More**. Put restricted destinations behind their capability. Keep pending setup reachable. Hide unfinished modules until usable.

**Information hierarchy**

- **Personal → My health** → Timeline, Documents, Results, Medicines, Visits. Open one item for source, original, related visit, next step and sharing controls.
- **Doctor → Patients** → Assigned patients or authorised search → Patient overview → Timeline, Consultations, Results, Medicines, Referrals. Open a shared item in a limited view when full chart access is absent.
- **Institution → Patients** → Registry → Local chart → Permitted clinical and administrative views. Registration staff see identity and appointment needs. Clinical tabs require separate access.
- **Institution → Work queues** → Department or service → Assigned, unassigned, overdue, completed → Task detail → Underlying authorised item. A supervisor may see workload totals without opening records.

### Proposed route map

`W` below means `/app/w/:workspaceId`. These are design targets. Keep existing paths working while migrating. In the first release the doctor view uses the institution workspace ID.

| Destination | Proposed path | Context rule |
|---|---|---|
| Account and join | `/app/settings`, `/app/join`, `/app/professional` | Account-level identity and credentials |
| Personal home and timeline | `W/me`, `W/me/health`, `W/me/health/:itemId` | Current personal subject only |
| Sharing and connections | `W/me/access`, `W/me/access/:grantId`, `W/me/providers` | Filter by subject and grant |
| Care and family | `W/me/care`, `W/me/family`, `W/me/card` | Verify delegated scope before changing subject |
| Clinical home and inbox | `W/doctor`, `W/doctor/inbox/:taskId` | Recheck practice and assignment on open |
| Clinical chart and referral | `W/doctor/patients/:patientId`, `W/doctor/referrals/:referralId` | Use the practice-local chart ID |
| Institution registry and operations | `W/org`, `W/org/patients/:patientId`, `W/org/queues/:queueId` | Authorise the action and facility |
| Team and governance | `W/org/team`, `W/org/departments`, `W/org/activity`, `W/org/settings` | Separate staff management from clinical access |

**Search scope** — Personal finds the current subject’s items. Doctor finds patients and tasks within one practice. Institution finds permitted local records and operational items. Never return a cross-workspace list of patient names.

**Migration rule** — Resolve old routes only after confirming the active workspace and item. Preserve return-to-list filters and position. Prompt before losing unsaved work. Clear old context data on switch or sign-out. Use opaque IDs. Move the current name search out of URL query strings before live use. Keep clinical text out of URLs, notifications and analytics.

<a id="patient"></a>
## 05 · Patient experience

**Home should answer** “What changed, what do I need to do, and who can see my information?” Show one next action first, followed by recent results, pending access requests and a shortcut to My health. With no data, offer **Create my record** or **Connect a provider**. Do not invent health scores.

| ID | Goal and path | Completion and recovery |
|---|---|---|
| P01 | **Start my record.** Sign up → verify email → Personal → create self-record → confirm details → open My health. | Show the saved record after refresh. If already registered, open it. If archived, offer restore before creation. |
| P02 | **Add a document.** My health → Add document → choose file and category → review subject and date → upload → wait for checks. | A successful upload appears once in the timeline, labelled “Added by you”. If checks fail, withhold the file, explain retry and preserve safe form inputs. |
| P03 | **Connect a clinic.** Providers → enter or scan an invitation → verify the requesting facility and identity → preview the connection → confirm. | Show the clinic and connection status. If identity is uncertain, offer assisted review without revealing other patient matches. No history moves automatically. |
| P04 | **Share selected records.** Open one or more items → Share → choose a verified doctor and practice → choose purpose, scope and duration → preview → confirm. | Show a receipt and **Manage access**. If the requested clinician cannot receive it, preserve selection and offer another verified recipient. See X1. |
| P05 | **Understand a result.** Home → New result → issuer, collection date and original report → review status → clinician message → next action. | Clearly distinguish “Awaiting review” from “Reviewed”. Display updated reports prominently. Offer a contact route if an expected response is overdue. |
| P06 | **Control access.** Share & access → Requests, Active, Ended or History → inspect recipient, items and purpose → approve, decline, end access or report a concern. | Confirm exactly what will stop. Record the outcome. Show when someone accessed an item only when supported by an actual access event. |
| P07 | **Manage care.** Care → upcoming visits, medicines, reminders and referrals → open task → confirm, reschedule or request help. | Show whether a request is pending or confirmed. A dismissed reminder never changes a clinician's prescription or closes a clinical task. |
| P08 | **Support a dependent.** Family → add or invite person → verify authority and limits → switch subject → perform permitted action → return to self. | Display subject on every action. Deny access when authority expires or is withdrawn. Require a separate process for guardianship changes. |
| P09 | **Use a health card.** My card → preview what a recipient can see → display or print identity card → rotate or disable code if lost. | The standard card starts a connection request. Any emergency profile is separate, opt-in and unavailable until its own policy and review are complete. |

**Patient detail screen, top to bottom** — Subject and item title → issuer and dates → review status and next step → original document → related events → sharing history and correction request. Highlight unknown dates explicitly. Offer a readable summary before loading a large file.

<a id="doctor"></a>
## 06 · Doctor experience

**Today should answer** “What requires my attention, which practice am I working in, and what can I finish now?” Put overdue and unassigned coverage issues ahead of routine appointments. Use a clear assignment, due time and primary action for each task. A target of 30 seconds to find essential history is a usability hypothesis to test.

| ID | Goal and path | Completion and recovery |
|---|---|---|
| D01 | **Start practising.** Account → professional profile → submit credentials → review → accept a practice invitation → confirm assigned scope → Today. | Credentials and practice membership are independent checks. While pending, show the missing step. Suspension disables affected clinical actions and routes open work to coverage. |
| D02 | **Prepare for a visit.** Today → appointment or authorised search → confirm patient and practice → review source-labelled summary and timeline. | Show allergies, medicines, history and relevant results only where supplied. Use “Unknown” when information is missing. A limited share opens only its own contents. |
| D03 | **Document a consultation.** Patient overview → Start visit → capture history, findings, assessment and plan → review → sign → issue patient instructions. | Drafts remain distinguishable from signed notes. Recover safely from interruption. A correction creates a linked amendment with author, date and reason. |
| D04 | **Request an investigation.** Visit → select test and facility → specify reason, recipient, responsible reviewer and due time → confirm → send. | Track acceptance and expected return. A declined order returns to the sender for action. An overdue result remains visible. See X2. |
| D05 | **Review a report.** Inbox → confirm patient, issuer and version → inspect original → document decision → assign follow-up or record why none is needed → communicate outcome. | Viewing alone does not finish the task. Record delivery separately. If access ends before review, retain a minimal unresolved task and request authorised access. |
| D06 | **Refer and receive feedback.** Chart → Refer → define question, recipient, relevant records and permissions → send → track → review specialist feedback. | Maintain a responsible sender until the receiving service accepts. Flag missing feedback and support reassignment. See X3. |
| D07 | **Prescribe and follow up.** Visit → confirm patient and medicine history → draft prescription → review and sign → issue → schedule follow-up. | Keep prescribed, dispensed and patient-reported use separate. Check corrections and cancellation before dispensing. Enable only after local clinical and regulatory review. |

**Chart layout** — Persistent patient and practice header → current warnings and their source → reason for visit → concise summary → dated events and original evidence → action panel. Show the last update on each summary item. A shared document cannot silently become part of the permanent practice chart.

**Independent practice** — Later, a verified doctor may set up an independent practice with explicit record custody, continuity cover, retention and closure procedures. Personal storage is never a substitute for a professional chart.

<a id="institution"></a>
## 07 · Institution experience

**Overview should answer** “Can my team operate today, what is waiting, and who owns the next step?” A new owner sees setup progress. Active facilities see their authorised queues, outstanding invitations, delayed results and open referrals. Use counts derived from real events.

| ID | Goal and path | Completion and recovery |
|---|---|---|
| I01 | **Register an institution.** Switcher → Set up an organization → type, name, location, contact and applicant authority → submit → manual review. | Current review outcomes include active, needs information, rejected and suspended. Show reason and permitted next action. While inactive, restrict operations and preserve Personal access. |
| I02 | **Bring in staff.** Team → Invite → named email and role → share link → recipient verifies and accepts → owner sets access separately. | Currently links are shared manually and expire after seven days. Revoke or replace failed invitations. Only owners invite admins. Show “Link created” until delivery is actually supported. |
| I03 | **Register a patient.** Registry → search before creating → confirm identity → create or open local chart → offer optional connection to Personal → check in. | Support people without accounts or smartphones. Send possible duplicates to authorised review. A failed connection never removes a local chart. |
| I04 | **Run a visit.** Reception check-in → nursing intake → assign clinician → consultation → diagnostics, dispensing or checkout → follow-up owner. | Each handoff records sender, destination, acceptance and unresolved work. Reassign if the recipient is unavailable. A completed visit can still have outstanding results. |
| I05 | **Release a result.** Lab queue → confirm order and patient → record specimen and report → authorised validation → release to permitted recipients → track review. | Block mismatches. A corrected version triggers a new review and notification to authorised recipients. Preserve prior versions. See X2. |
| I06 | **Manage teams.** Team → site and department → assign capabilities and coverage → preview access impact → confirm. On departure, remove access and reassign work. | Flag orphaned tasks. Protect the last accountable owner. Record who changed access, when and why. Staff removal and owner transfer are future work. |
| I07 | **Monitor service.** Overview → filter facility, service and period → inspect late items → assign cover or escalate → confirm resolution. | Report missing data separately from zero. Restrict drill-down to permitted details. An administrative report cannot grant clinical access. |

### Target permissions by job

These are proposed capabilities to replace reliance on broad institution-wide grants. One person can have more than one assignment. Check each action in the current workplace.

| Job | Minimum useful view and action | Requires a separate grant |
|---|---|---|
| Owner or administrator | Review setup, invitations, access and aggregate workload | Opening clinical content or signing care decisions |
| Reception | Search local identity, register, book and check in | Reading results and consultation notes |
| Nurse | Assigned intake, vitals, observations and handover | Prescribing or signing a doctor's note |
| Doctor | Assigned charts, authorised shares, encounters, requests and review | Other teams’ charts and organisation administration |
| Laboratory staff | Assigned orders, specimen tracking and draft reports | Final release by an authorised validator |
| Pharmacist | Valid prescriptions, relevant safety information and dispensing | Unrelated clinical history |
| Billing staff | Chargeable services, invoices, payments and payer status | Full clinical documents |
| Platform reviewer | Institution identity and applicant authority | Routine access to patient charts |

Start with the clinic and laboratory. Add radiology, pharmacy, billing, multiple branches and insurer workflows as distinct modules when the supporting operations exist.

<a id="shared"></a>
## 08 · Journeys that cross workspaces

### X1 · One report, one doctor, one documented response

**Pilot scenario** — Amaka has a report in Personal. Dr Ade works at two clinics. Amaka selects Dr Ade **at Clinic A**. Clinic B must learn nothing about the share. All names here are fictional.

| Step | Patient | Doctor | Institution and system |
|---|---|---|---|
| 1. Select | P04 selects report version 1 and previews recipient, purpose, expiry and allowed use. | No content yet. | Check subject authority, recipient eligibility and clinic status. |
| 2. Confirm | Sees an active share and can end it. | Clinic A inbox receives one review request. | Store grant and task together or recover a failed delivery. Record the event once. |
| 3. Open | Sees an access event after a successful read. | D02 confirms context and opens only the report. | Check grant afresh. Deny Clinic B and any unlisted item. |
| 4. Decide | Sees “Awaiting review” until sign-off. | D05 records a response and follow-up owner, or documents that no follow-up is required. | Track signed review separately from message delivery. |
| 5. Respond | P05 reads the next step and can request help. | Sees failed delivery or outstanding follow-up. | I07 routes failed contact to staff. Close only after defined obligations are resolved. |

**Exception** — Amaka ends access between steps 2 and 3. Remove content access immediately, including download requests. Show the doctor an unavailable task with a safe resolution path. Preserve the minimum permitted audit history. Do not mark it reviewed. Do not silently import a copy into Clinic A.

### X2 · Clinic order to external laboratory and back

1. **D04** sends an order containing a shared order reference, minimum patient identifiers, requested test, ordering practice and named reviewer or covered queue.
2. **I05** verifies patient and order at the laboratory. If ambiguous, pause for reconciliation. Never attach the result to the closest name match.
3. The authorised laboratory validator releases a versioned report. Match it to the order, give the responsible clinician a review task and follow the agreed patient release policy.
4. **D05** records a decision. **P05** sees the authorised report, review state and clinician instructions. **I07** tracks undelivered messages and overdue actions.
5. On correction, retain the original with a superseded label, notify authorised recipients, reopen review for the new version and reconcile any affected instructions.

**Safety boundary** — Before a pilot, each facility defines urgent escalation, backup coverage, release timing and manual fallback. An in-app alert alone cannot serve as the urgent escalation process. Keep the existing clinical process in place until the new workflow is approved and tested.

### X3 · Referral with a return plan

**D06 at Clinic A** prepares a focused question and selected evidence → **P06** authorises the proposed sharing where required → **Clinic A** sends the referral → **Clinic B** accepts or returns a reason → **P07** sees the appointment → **specialist** sends findings and a return plan → **Clinic A** acknowledges and assigns the next action → **patient** receives instructions.

A declined referral returns to the sender. A missed visit creates a contact task. Missing specialist feedback stays due. Record the handover explicitly so the patient never has to infer which clinic to contact.

<a id="states"></a>
## 09 · States, exceptions and accessibility

### State names and responsible parties

| Object | Main progression | Exception and owner |
|---|---|---|
| Provider connection | Requested → identity checked → connected | Disputed or disconnected → authorised identity reviewer. Re-evaluate linked grants. |
| Professional credential | Submitted → under review → verified | More information, rejected, expired or suspended → credential reviewer and practice administrator |
| Share request | Requested → approved → active → expired | Declined, cancelled or revoked → grant holder sees reason where permitted. A patient-initiated share starts at confirmation. |
| Report | Draft → validated → released | Withheld or superseded → issuing laboratory. Version history stays traceable. |
| Review task | Assigned → opened → reviewed → disposition recorded | Overdue, blocked or reassigned → named reviewer and service cover |
| Patient communication | Queued → sent → delivered → acknowledged when required | Failed or unconfirmed → contact queue. A sent message does not prove receipt. |
| Follow-up | Assigned → scheduled → completed | Missed, declined or unable to reach → document next action, owner and resolution |
| Referral | Sent → accepted → seen → feedback returned → acknowledged → closed | Declined, overdue or cancelled → originating team coordinates an alternative |

**Completion rule** — For any case, show linked open tasks after its main event ends. A report can be released while review remains pending. A doctor can complete review while patient contact is unresolved. A referral appointment can finish before feedback returns.

### Behaviour shared by all screens

| Condition | Required experience |
|---|---|
| Loading or switching | Clear the previous subject immediately. Show the destination context and loading status. Prevent actions until current permissions resolve. |
| Empty | Explain the first useful action. Distinguish “No records yet”, “No matches” and “You need access”. |
| Offline or interrupted | Show the last confirmed status. Label drafts and unsent changes. Retry safely without duplicate orders, shares or uploads. Do not cache clinical content offline until an approved device policy exists. |
| Conflicting edits | Keep the local draft safely while showing the latest version. Require review before retrying. Never silently overwrite a signed record. |
| Access denied, revoked or expired | Remove protected content, explain the next action and provide a safe return. Avoid confirming another patient's identity. |
| Failed notification | Keep the underlying task open. Offer an authorised alternative contact route and record the outcome. |
| Shared phone or low bandwidth | Hide clinical details in notifications. Provide text-first views, file sizes, optional downloads, sign-out and assisted alternatives for people without smartphones. |
| Accessibility | Use keyboard-operable controls, visible focus, labelled fields, text alongside status colours, legible dates with time zones and announced errors. Test narrow screens, zoom and screen readers. |

<a id="build"></a>
## 10 · Build sequence and acceptance

Work from left to right through a complete journey. Ship a small working interaction before exposing the next navigation destination. These are proposed increments, with no calendar or staffing assumptions.

| Stage | Scope and dependencies | Evidence required to move forward |
|---|---|---|
| S0 · Reconcile baseline | Recheck section 02, local changes, branch, tests and deployed configuration. Track external verification separately. | Updated checkpoint with exact evidence, discrepancies and known failures. Safe local work can proceed while deployment checks remain open. |
| S1 · Timeline | P01–P02 and existing institution chart. Reuse stored documents, permissions and record detail. | A patient and an authorised staff member can each find a document in the correct context. No synthetic clinical facts. |
| S2 · Identity and practice | P03, basic P09, D01, I01–I03 and access portion of I06. Resolve identity and credential policies. | Two practices, one doctor, one linked chart. Denials, revocation, subject mismatch and recovery tested. |
| S3 · Selected sharing | P04, P06, D02 and X1 steps 1–3. Add limited recipient inbox, grant history and access events. | A selected version opens only in the intended context. Expiry and withdrawal block fresh access. |
| S4 · Review and response | P05, D05, I07 and X1 steps 4–5. Add coverage and delivery recovery. | Demonstrate X1 end to end, including a failed contact and a doctor changing practices. First candidate for a controlled pilot. |
| S5 · Connected diagnostics | D03–D04, I04–I05 and X2. Agree issuer, patient matching, correction and escalation procedures. | A report returns to the right reviewer. A corrected version reopens work. Mismatch and outage drills pass. |
| S6 · Continuity | P07, D06, X3, follow-up coverage and team administration. | Trace a referral through feedback and patient instructions. Demonstrate rejection and no-show recovery. |
| S7 · Expansion | P08, expanded P09, D07, independent practice, medication support, branches, pharmacy, billing and integrations. | Each module has a named operator, approved scope, measured demand and its own acceptance scenarios. |

**Why start here** — The document timeline makes existing data easier to use immediately. It also gives patients an item to share and doctors an original to review. S2–S4 then test whether two independent parties can finish a handoff before the team invests in full hospital operations.

**Later options** — Evaluate structured exchange with existing record systems, offline clinical work, dictation and plain-language explanations separately. For assisted writing, retain original evidence, identify generated drafts and require appropriate human approval. Keep autonomous diagnosis, unreviewed orders and unrestricted public medical folders outside this plan.

<a id="first-slice"></a>
### S1 · First implementation brief

**User story** — I want to find a previous report by date and source so I can open the right document during a visit.

1. Start in `src/app/WorkspaceRecords.tsx` and `src/app/PatientDocuments.tsx`. Inspect the document response and tests. Retain the existing record URL and upload/download behaviour.
2. Add **Timeline** and **Documents** within an open record. Keep both views on the same authorised document data. Start with a document-only timeline, newest upload first, and a stable tie-breaker. See `shared/documents.ts` and `src/api/documents.ts`. The current item fields are `id`, `name`, `category`, `bytes`, `uploadedBy` and `createdAt`.
3. Each row shows category, available title, source if known, clearly labelled upload date and the existing permitted action. Never infer a test date, issuer verification or clinical review from a filename, uploader or upload time.
4. Handle empty, loading, error, retry, read-only, archive and stale access states. Refresh both views after a successful upload. Recheck the patient when using browser Back or a direct detail link.
5. Verify T01–T03 below on desktop and narrow mobile layouts. Keep outstanding S0 checks visible. Stop this increment before adding sharing, new account types, AI or fabricated event data.

<a id="tests"></a>
### Acceptance scenarios

Use synthetic fixtures only. Example set — Amaka and another patient with a similar name, one doctor at Clinics A and B, a receptionist, a lab validator and an administrator with no chart grant.

| ID | Exercise | Expected evidence |
|---|---|---|
| T01 | Upload a report, retry the same operation, refresh and open it from both views. | Exactly one stored item and one timeline entry. Dates and source labels are truthful. |
| T02 | Switch between two charts, then from the clinic to Personal, including during a slow request. | No previous patient content flashes or persists. Back and refresh show the intended context or a safe denial. |
| T03 | Try read-only, archived, no-grant, revoked and unrelated-account access. | UI and server respect existing restrictions. No unauthorised file access. A failed load cannot look like an empty chart. |
| T04 | Create two similarly named charts. Invite one verified address. Try another account, request help, then try clinic approval without patient confirmation. | Only the intended account sees the clinic. No chart details, merge, or approval on an uncertain match. The clinic can still use the chart. Restart with a fresh invitation after review. |
| T05 | Repeat with a pending institution, revoked edit grant, wrong email and expired invitation. For D01 check a doctor at two practices with one linked chart. Expire the credential, suspend one practice membership, revoke an assignment and retry with a different chart. | No new authority, file access or membership. The patient can withdraw. Personal stays usable. Only a current credential, active practice and membership, and a current assignment for that exact chart pass the demo check. |
| T06 | Share one item with the doctor at A. Try B, another item and a second recipient. | Only the selected version is accessible in A. Opening creates the correct history event. |
| T07 | Withdraw or expire a share after inbox delivery and before download. | Fresh reads fail. Review remains unresolved with a safe next action. |
| T08 | Open a report without reviewing it, then sign a response and simulate failed delivery. | Separate review and communication states. A responsible person owns the failed contact. |
| T09 | Release a corrected report after initial review. | The old version is labelled, the new version reaches the right team and a new review is required. |
| T10 | Decline a referral, miss a visit or remove an assigned clinician. | The originating or covering team receives work. No case silently closes. |

**Checks for a code change** — Inspect `package.json` first. At this snapshot the local checks are `npm run lint`, `npm test` and `npm run build`. Record what actually ran. Add focused interaction and permission tests for the changed flow. A build alone cannot demonstrate a patient journey.

**Measure the pilot** — Compare with the clinic's current process. Track median time to find the correct report, reviews completed by their agreed deadline divided by reviews due, failed patient contacts still unresolved, and referrals with feedback divided by referrals due for feedback. Report exclusions and late cases. Investigate wrong-patient or unauthorised disclosures immediately. Never include identifiable records in product analytics.

**Before real patient use** — Complete local privacy and clinical governance review, establish the lawful basis and retention rules for each exchange, verify identity and reviewer operations, and test live authentication, storage, scanning, recovery, access revocation and incident response with synthetic data. Require named clinical cover and tested downtime procedures. Record separate approval for the intended pilot scope.

<a id="restart"></a>
## 11 · Continuity between Codex sessions

### Current handoff

| Field | Last recorded value |
|---|---|
| Snapshot | 28 December 2026 · GitHub main at `afd6dac`. Local main at `a8d8151` retains earlier edits and both S2 increments. Compare against GitHub before publishing. |
| Current stage | S2 · P03 and part of D01. The identity demo is enabled in tests or with local PGlite, the demo project and Firebase Auth emulator. It grants no new record access. |
| Decision · 27 December 2026 | For synthetic P03 and I03 only, match an invitation to a verified email in Personal, then bind the reply to the account. This tests consent without issuing links or exposing patient names. One outstanding request or connection per chart and address at a clinic. Invitations expire after seven days. A changed chart or uncertain match requires removal and a fresh invitation. An editor simulates the registration check. A and B remain open for real use. |
| Decision · 28 December 2026 | For synthetic D01 and I06, separate credential status and expiry, active institution, clinical membership and an unrevoked, unexpired assignment to a specific active chart. Existing administrative roles, record grants and patient links do not establish eligibility. A check is a snapshot. Existing record permissions remain independent, including during suspension. Decision B is open for live use. |
| Changes | Migration `0008_practice_eligibility`, `server/db/schema.ts`, `server/professional.ts`, `server/workspaces.ts`, `shared/professional.ts`, `src/app/ProfessionalPage.tsx`, `professional.css`, routing and workspace navigation. P03 and D01 share the local demo flag. Direct visits now reserve mobile navigation space for the emulator warning. |
| Automated evidence | 56 tests across 12 files passed locally with PGlite. Added six server and four UI cases. T05 covers wrong scope, expiry, suspension, revocation, archived charts, linked chart isolation, membership removal, fresh checks and recovery. Type checking, production build, migration drift and whitespace checks passed. |
| Walkthrough evidence | Chromium at 1340, 375 and 320 px with synthetic accounts. Switched practices, checked assigned and unassigned IDs, verified expired and suspended states and returned to Personal from a denied organisation. Checked keyboard submission, narrow layout, direct reload and demo warning placement. |
| Open checks | Credentials, membership and assignments were seeded. No reviewer workflow, live clinical authorisation, automatic coverage, physical-device or screen-reader validation. S0 live authentication, storage, scanning, revocation and recovery remain open. No deployment. |
| Next bounded task | S2 · D01 credential submission and independent review in the local demo. Start at `server/professional.ts` and `server/review-organization.ts`. Use synthetic evidence only. Test pending, request for information, resubmission, independent decision, self-review denial and audit history. Approval alone must never create an assignment or widen chart access. |

### Decisions to resolve before dependent work

| Decision | Proposed starting point | Who should confirm and when |
|---|---|---|
| A · Patient matching | Explicit patient confirmation and provider checks, with manual review for uncertainty. Keep local charts independent. | Product, privacy and registration leads before S2 |
| B · Professional authority | Verified credential plus current practice membership and scoped clinical assignment. Define rechecks, suspension and coverage. | Clinical governance and institution lead before S2 |
| C · Sharing | Named recipient at one practice, selected versions, explicit expiry, view-only by default. Define copying, retention and revocation limits. | Privacy and clinical leads before S3 |
| D · Review responsibility | Assign a named reviewer and backup. Agree acceptance, communication and escalation deadlines with each site. | Clinical operations before S4 |
| E · Result release | Agree timing, sensitive categories, urgent escalation and corrections with the sending lab and receiving clinic. | Laboratory and clinical leads before S5 |
| F · Delegation and emergencies | Separate consent, guardianship, emergency disclosure, expiry and dispute processes. | Privacy and clinical leads before enabling either feature |

### Paste into a new Codex session

```text
Resume work on Medic Vault. Read MEDIC_VAULT_IA_UX.md at the repository root,
especially sections 01, 02, 10 and 11.
Check the current branch, commit, working tree and relevant project instructions.
Preserve existing edits. Compare the last checkpoint with mounted screens,
server permissions, stored data and tests. Report meaningful differences.

Follow my current request. If I ask you to continue building, take the next
unfinished stage and implement one bounded journey. Use its acceptance scenarios
and synthetic data. Leave unrelated modules unchanged. Do not assume proposals
are already built or approved for live clinical use.

At the end, update the handoff with what changed, what was actually verified,
what is still open and the next exact task. Keep the journey IDs stable.
```

### How to update this file

Keep one current handoff. When a stage changes, update the relevant baseline row and the handoff together. Preserve the proposed flow until implemented or explicitly revised. Record a decision with its date, rationale and impacted journey IDs. If only a portion ships, name the missing transition. Include no patient details, access links, credentials or private test fixtures.

```markdown
### YYYY-MM-DD · Stage and journey IDs
- Branch and revision, including outstanding local edits —
- Behaviour now working and files changed —
- Evidence from tests and manual walkthroughs —
- Untested, failed or blocked items —
- Decision made, reason and affected flows —
- Next task, first file to inspect and acceptance scenario —
```

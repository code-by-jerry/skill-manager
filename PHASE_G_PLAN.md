# PHASE_G_PLAN.md — Projects v2 (rev 2, after security review)

> Read `AGENTS.md` and this file fully before coding. **This file overrides `AGENTS.md` and `ANTIGRAVITY_PLAN.md` wherever they conflict**, specifically the rule "all data lives under `users/{uid}`": from Phase G on, *Projects* data lives in a shared top-level `projects` collection. Money and Study stay under `users/{uid}`, private. Work one phase at a time and stop after each for review.

## 0. What changed in rev 2 (review findings, already fixed below)

| # | Finding in rev 1 | Fix in rev 2 |
|---|---|---|
| 1 | Invited (non-full) people could not use the timer, inbox or planner: private state lived in `users/{uid}`, which the rules allow for full users only. | New `approvedUsers/{email}` collection and `users/{uid}/state/*` documents (section 3 and 4). |
| 2 | A batch that creates a project **and** its tasks fails: rules `get()` sees the state *before* the batch, so the project does not exist yet. | Project document first, children in later commits (all bulk flows, section 5). |
| 3 | "A batched write prevents duplicate task codes" was wrong; batches do not prevent races. | Task creation uses a **transaction**, and the rules enforce the counter (section 4 and G1a). Creating tasks needs an online connection. |
| 4 | Any participant could forge `createdByEmail`, change a task `code`, or assign a task to a non-member. | Field validation and immutability in the task rules. |
| 5 | A Manager could rewrite the managers list or leave `participants` inconsistent. | Only the owner changes Managers; managers must be a subset of participants; only full users can be Managers. |
| 6 | No limit checks, no tests for the rules. | Size/enum validation, a rules test plan (G1b), and a manual playground checklist. |
| 7 | Real emails had to be hand-merged into `firestore.rules` on every publish (easy to get wrong, and two lists to keep in sync). | `scripts/render-rules.mjs` builds the publishable rules from `.env.local` (G1a). |
| 8 | G1 was too big, and the migration of real data was bundled with the team UI. | Split into **G1a** (data + migration + rules) and **G1b** (team, invites, access). |

> **Not failproof, and cannot be on the free plan.** See section 9 for what the rules cannot guarantee. Treat the team as trusted people, not adversaries.

---

## 1. Goals

A "not too heavy" project workflow for a small team on **Firebase Spark (free) + Vercel**, still a Vite + React app (no Next.js migration; there is no server code):

- Projects and tasks with **assignees**, estimates, tags and due dates.
- **Time logs** (timer + manual) and a weekly timesheet.
- **Task activity log** and comments.
- **Day planner** and **Inbox** (in-app reminders).
- **Workload** and **Reports**.

Out of scope: Gantt, phases, approvals, templates, followers, attachments, push/email notifications, "Write with AI" (needs the VPS), Cloud Functions (paid plan), ownership transfer.

---

## 2. Access model

| Who | Money / Study | Own projects | Projects they were added to |
|-----|---------------|--------------|-----------------------------|
| **Full user** (2 to 3 people in `VITE_ALLOWED_EMAILS` and in the rules) | Own data only, always private | Manager (owner) | Manager or Member |
| **Invited person** (not full) | No access | None | **Member only** |
| **Anyone else** | Blocked | Blocked | Blocked |

- Sharing is **per project**, not per module.
- Roles: **Manager** (edit project, manage Members, edit/delete any task, see all time entries and team reports, delete any comment) and **Member** (create/edit tasks, comment, log and see their **own** time).
- The **owner** is always a Manager and cannot be removed or demoted.
- **Only full users can be Managers.** To make an invitee a Manager, first make them a full user (add the email to `VITE_ALLOWED_EMAILS` and republish the rules).
- **Only the owner adds or removes Managers.** Managers add, remove and edit Members.
- **Invite = add the person's Gmail to the project's team.** Nothing is emailed (free plan); the owner shares the app link. The person must sign in with that exact Google account.
- Firebase Auth accepts **any** Google account. All protection is in the Firestore rules; the client check is only for user experience.

---

## 3. Firestore data model

```
projects/{projectId}
  name, description, status ('active'|'paused'|'done'), color, dueDate, archived
  key            // 2-5 uppercase letters for task codes, e.g. "WEB"
  nextTaskNumber // integer counter, starts at 1
  ownerUid, ownerEmail
  team: [{ email, role: 'manager'|'member', name?, capacityHoursPerWeek }]   // display data
  managers: string[]      // lowercase emails (derived from team; includes owner) <- used by rules
  participants: string[]  // lowercase emails (derived from team; everyone)       <- used by rules/queries
  createdAt, updatedAt

projects/{projectId}/tasks/{taskId}
  code ('WEB-12'), number (int), title, notes, status ('todo'|'doing'|'blocked'|'done'),
  priority ('low'|'medium'|'high'), dueDate 'YYYY-MM-DD'|null, estimateMinutes?,
  tags: string[], subtasks: {id,title,done}[],
  assigneeEmail|null (always present), createdByEmail, createdAt, updatedAt, completedAt|null,
  milestoneId?   // OWNER-ONLY private Study link, see section 6

projects/{projectId}/activity/{activityId}
  taskId|null, type ('created'|'status'|'assignee'|'due'|'priority'|'estimate'|
                     'edited'|'comment'|'time'|'team'|'archived'),
  actorEmail, actorName, summary (string <= 500), data {from?,to?}, mentions: string[], createdAt

projects/{projectId}/timeEntries/{entryId}
  taskId, taskCode, userEmail, date 'YYYY-MM-DD', minutes (int 1..1440),
  note?, source ('timer'|'manual'), createdAt

approvedUsers/{emailLowercase}        // { email, invitedByEmail, createdAt }; created by a full user when adding a non-full person

users/{uid}/state/timer               // private running timer { projectId, taskId, taskCode, taskTitle, startedAt }
users/{uid}/state/inbox               // private { lastSeenAt, dismissed: string[] (max 200) }
users/{uid}/state/planner-YYYY-MM-DD  // private { items: [{ projectId, taskId }] }
```

Rules for the model:
- `managers` and `participants` are **always written together with `team`** in one update, lowercase, de-duplicated. The rules trust only `managers`/`participants`; `team` is display data (a mismatch is cosmetic, not a security hole).
- Emails are always lowercase. A person's Google account email must match exactly (Gmail dot/plus variants are different strings here).
- Dates are `'YYYY-MM-DD'` strings; timestamps are ISO strings; run `stripUndefined()` before writes.
- Money amounts never appear in shared data.
- **Task numbers** are assigned inside a transaction (section 4 and G1a).
- Design size: about up to 10 projects and 5 people each. Do not build for more.

---

## 4. Security rules

Keep the existing `users/{uid}/{document=**}` rule (full users only) unchanged. Everything below is **added**. This is a **sketch**: the structure and checks are the requirement; Antigravity must validate the syntax with the Firebase Rules Playground or emulator (G1b) and fix details, but must not weaken any check.

```
// ---- top-level helpers (inside match /databases/{database}/documents) ----
function signedIn() { return request.auth != null && request.auth.token.email_verified == true; }
function me() { return request.auth.token.email.lower(); }
function fullUsers() { return ['you@example.com', 'partner@example.com']; }  // generated from VITE_ALLOWED_EMAILS
function isFullUser() { return signedIn() && me() in fullUsers(); }
function isApproved() {
  return isFullUser()
    || (signedIn() && exists(/databases/$(database)/documents/approvedUsers/$(me())));
}

// existing, unchanged: users/{uid}/{document=**}  -> isFullUser() && auth.uid == uid
match /users/{uid}/state/{docId} {          // timer, inbox, planner days (non-full invitees too)
  allow read, write: if isApproved() && request.auth.uid == uid;
}

match /approvedUsers/{emailId} {
  allow read: if signedIn() && (me() == emailId || isFullUser());
  allow create, update, delete: if isFullUser();
}

match /projects/{projectId} {
  allow read: if signedIn() && me() in resource.data.participants;

  // a new project starts with the owner only
  allow create: if isFullUser()
    && request.resource.data.ownerUid == request.auth.uid
    && request.resource.data.ownerEmail == me()
    && request.resource.data.managers == [me()]
    && request.resource.data.participants == [me()]
    && request.resource.data.nextTaskNumber == 1
    && request.resource.data.name is string && request.resource.data.name.size() <= 120;

  allow update: if signedIn() && (
    // Managers
    ( me() in resource.data.managers
      && request.resource.data.ownerUid == resource.data.ownerUid
      && request.resource.data.ownerEmail == resource.data.ownerEmail
      && resource.data.ownerEmail in request.resource.data.managers
      && request.resource.data.participants.hasAll(request.resource.data.managers)
      && request.resource.data.participants.size() <= 25
      && request.resource.data.managers.toSet().difference(fullUsers().toSet()).size() == 0
      && ( request.resource.data.managers.toSet() == resource.data.managers.toSet()
           || request.auth.uid == resource.data.ownerUid )          // only the owner changes Managers
      && request.resource.data.name is string && request.resource.data.name.size() <= 120 )
    ||
    // Members: only bump the task counter by exactly 1
    ( me() in resource.data.participants
      && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['nextTaskNumber', 'updatedAt'])
      && request.resource.data.nextTaskNumber == resource.data.nextTaskNumber + 1 )
  );

  allow delete: if signedIn() && resource.data.ownerUid == request.auth.uid;

  function project() { return get(/databases/$(database)/documents/projects/$(projectId)).data; }
  function isParticipant() { return signedIn() && me() in project().participants; }
  function isManager() { return signedIn() && me() in project().managers; }

  function validTask(t) {
    return t.title is string && t.title.size() > 0 && t.title.size() <= 200
      && t.status in ['todo', 'doing', 'blocked', 'done']
      && t.priority in ['low', 'medium', 'high']
      && t.tags.size() <= 20 && t.subtasks.size() <= 100
      && (t.assigneeEmail == null || t.assigneeEmail in project().participants);
  }

  match /tasks/{taskId} {
    allow read: if isParticipant();
    allow create: if isParticipant() && validTask(request.resource.data)
      && request.resource.data.createdByEmail == me()
      && ( isManager() || request.resource.data.number == project().nextTaskNumber );
    allow update: if isParticipant() && validTask(request.resource.data)
      && request.resource.data.code == resource.data.code
      && request.resource.data.number == resource.data.number
      && request.resource.data.createdByEmail == resource.data.createdByEmail;
    allow delete: if isManager() || (isParticipant() && resource.data.createdByEmail == me());
  }

  match /activity/{activityId} {
    allow read: if isParticipant();
    allow create: if isParticipant() && request.resource.data.actorEmail == me()
      && request.resource.data.summary is string && request.resource.data.summary.size() <= 500;
    allow update: if false;
    allow delete: if isManager() || (isParticipant() && resource.data.actorEmail == me());
  }

  match /timeEntries/{entryId} {
    allow read: if isManager() || (isParticipant() && resource.data.userEmail == me());
    allow create: if isParticipant() && request.resource.data.userEmail == me()
      && request.resource.data.minutes is int
      && request.resource.data.minutes > 0 && request.resource.data.minutes <= 1440;
    allow update: if (isManager() || (isParticipant() && resource.data.userEmail == me()))
      && request.resource.data.userEmail == resource.data.userEmail
      && request.resource.data.minutes is int
      && request.resource.data.minutes > 0 && request.resource.data.minutes <= 1440;
    allow delete: if isManager() || (isParticipant() && resource.data.userEmail == me());
  }
}
```

Implementation notes that follow from the rules:
- **`get()` sees the state before a batch or transaction commits.** So: write the **project document first (its own commit)**, then tasks/activity/time entries. This applies to project creation, the migration, demo data and JSON import.
- **Task creation = transaction:** read the project's `nextTaskNumber`, then write the task (`number` = that value, `code` = `KEY-number`), the project counter (+1) and the activity entry together. Concurrent creators get a retry instead of duplicate codes. Transactions need a connection, so **creating a task while offline is not supported** (editing and moving tasks still work offline).
- **Bulk delete of a project (owner only):** delete `tasks`, `activity` and `timeEntries` in chunked batches, then the project document last (the child rules need it to exist). Rules allow only a limited number of document-access calls per batch (20). Firestore normally caches repeated `get()` on the same document, but **verify with a real batch of 50+ documents**; if it is rejected, use batches of at most 20.
- **Member time-entry queries must include `where('userEmail', '==', myEmail)`**; managers may query without it.
- A removed person's open listeners will fail with `permission-denied`: handle it with a friendly "You no longer have access to this project" and drop the project from the UI.
- The managers-only-full-users check means a manager who is not in the rules' full list is rejected at write time; the UI must not offer the Manager role to non-full people.

---

## 5. Access and navigation changes

- **AuthProvider after Google sign-in:**
  - Email in `VITE_ALLOWED_EMAILS` = **full user**.
  - Otherwise `getDoc(approvedUsers/{email})`. If it exists, allow as a projects-only user. If not, sign out with "Your account has not been invited to any project."
  - Expose `isFullUser`.
- **Projects-only users** see only the Projects module: hide the module switcher, the Study and Money routes, and Settings sections that need private data. Do **not** mount the Study and Money providers for them.
- **Projects list:** one listener on `projects where participants array-contains myEmail`. Own projects and "Shared with me" are separated by `ownerUid`. (Verify in the emulator that this query is accepted by the read rule.)
- **Projects sub-navigation (final):** Projects, Board, My Tasks, Planner, Time, Inbox, Workload, Reports.
- **Bulk flows** (migration, demo data, JSON import) always commit the project document first, then children.

---

## 6. Interaction with Money and Study (privacy)

- `MoneyEntry.projectId` keeps working because **project IDs are preserved** by the migration.
- The project spend panel and the project picker in the money drawer appear only for projects where `ownerUid == my uid`. Members never see money data.
- "Create task from milestone" and the Learning badge work only on the owner's own projects. `milestoneId` is resolved against the viewer's own Study data; if it does not resolve, show nothing.
- Export/backup includes projects the user **owns** (with tasks, activity and time entries). "Clear all my data" warns that owned projects and their team's access will be deleted, and requires typing `DELETE`.
- Demo data creates demo projects (`demo: true`) owned by the user, using the project-first write order.

---

## 7. Phases and prompts

### PHASE G1a — Shared data layer, migration, rules (no team UI yet)

**Deliverables**
1. New data layer `src/data/projects/` for the shared structure (types, repository, `projectsApi`), replacing the `users/{uid}/projects` and `users/{uid}/tasks` paths. Keep the existing ProjectsProvider API shape where possible so screens change little. For now every project has only the owner on the team.
2. **Task creation by transaction** (section 4), with `key` generation for new projects (unique among the owner's projects), and task activity `created` written in the same transaction.
3. **Migration** (Settings → Data → "Move my projects to shared projects"): for each project under `users/{uid}/projects`: (a) commit `projects/{sameId}` first with `nextTaskNumber: 1`, owner-only team, generated `key`; (b) then write its tasks to `projects/{id}/tasks/{sameTaskId}` in batches with `number`/`code` assigned in creation order, `assigneeEmail` = owner, `createdByEmail` = owner; (c) then update `nextTaskNumber` to N+1. Idempotent (same IDs, skips what exists), preview of counts, progress, and recorded in `meta/migration.projectsMigrated`. **Never delete the old documents automatically**; add a separate confirmed "Delete old copies" button, enabled only after a successful migration and a verification step that compares counts.
4. **Rules:** replace the Projects part of `firestore.rules` with section 4 (use `you@example.com` style placeholders in the committed file) and add `scripts/render-rules.mjs`: it reads `VITE_ALLOWED_EMAILS` from `.env.local`, fills `fullUsers()`, and writes `firestore.rules.publish` (gitignored). Add `npm run rules:render`. The owner pastes `firestore.rules.publish` into the Firebase Console. This keeps one source for the email list.
5. Money/milestone-link handling per section 6 (owner-only). Update backup/export/import/demo/clear per section 6.
6. Update `AGENTS.md`: replace the "everything under `users/{uid}`" data rule with "Money and Study are under `users/{uid}`; Projects are in top-level `projects/{id}` per `PHASE_G_PLAN.md`".
7. Unit tests for pure helpers: email normalisation, team to managers/participants derivation, key generation, task code formatting, migration mapping (including idempotency).

**Acceptance:** all existing projects, tasks and money-to-project links work after the migration; new task codes are sequential per project; two browsers creating tasks at once never produce the same code; JSON backup of the shared projects round-trips; `npm run build`, `npm run lint` (0 warnings) and `npm run test` pass.

**Prompt to paste**
```
Read AGENTS.md and PHASE_G_PLAN.md completely. Proceed with PHASE G1a only (section 7). Follow section 4 for the rules (treat the rules text as a sketch: validate it in the Rules Playground or emulator if available, fix syntax, but never weaken a check) and section 4's implementation notes exactly: project document first and children after in every bulk flow, task creation by transaction, no automatic deletion of old data. Post a short plan first (files to change, the migration steps, how existing providers will be adapted), then implement. Keep the existing design, hooks and component patterns; do not restyle screens. No new libraries. Verify build, lint (0 warnings) and tests, update PROJECT_STATUS.md, commit, then stop with a summary, the exact steps I must do to publish the rules (via scripts/render-rules.mjs), and manual test steps. Do not start G1b until I say "next".
```

### PHASE G1b — Team, invites, access control, rules tests

**Deliverables**
1. **Team panel** on each project: add by Gmail (+ optional display name, weekly capacity), change a Member's capacity, remove. Managers (full users) manage **Members**; **only the owner** adds or removes **Managers**, and the Manager role is offered only for full users. Validate emails, lowercase, no duplicates, owner locked, max 25 people. Adding a non-full person first writes `approvedUsers/{email}` and then updates the project (`team`, `managers`, `participants` together). Show a copyable app link with "Ask them to sign in with this exact Google account."
2. AuthProvider invite flow and projects-only restrictions (section 5), including friendly handling of `permission-denied` after removal.
3. "Shared with me" section on `/projects` and a role badge on cards. Members cannot edit project settings or the team (hide the controls; the rules enforce it).
4. **Rules tests (recommended).** Ask me before installing `@firebase/rules-unit-testing` and `firebase-tools` (the Firestore emulator needs Java installed). Add `npm run test:rules` running the emulator. Test at least:
   - full user A can create a project; invited B (Member) can read it, create/edit tasks, log own time, cannot edit the project name, team or managers, cannot read A's time entries, cannot delete tasks created by others.
   - stranger C (not invited) cannot read or write anything; B cannot read `users/{A}` data; B can write `users/{B}/state/timer` but not `users/{B}/moneyEntries`.
   - B cannot make themselves Manager; a non-owner Manager cannot change the managers list; the owner cannot be removed; a non-full email cannot be added as Manager.
   - a Member cannot set a task assignee who is not on the team, change a task code or `createdByEmail`, or bump `nextTaskNumber` by more than 1.
   - a Member time-entry query without `userEmail` is rejected; a Manager query is allowed; list query `participants array-contains me` works.
   - batch delete of 50+ child documents by the owner (confirms the access-call limit behaviour).
   If the emulator is not possible, write the same cases as a manual **Rules Playground checklist** in `RULES_TEST_CHECKLIST.md`.
5. Update README/DEPLOY.md with the rules publishing steps.

**Acceptance:** with two Google accounts (A full, B invited): B sees only the shared project, cannot see Study or Money, cannot edit the team; removing B from the team makes the project disappear for B; stranger C is signed out with the not-invited message; the rules tests (or the manual checklist) all pass.

**Prompt to paste**
```
next

Proceed with PHASE G1b of PHASE_G_PLAN.md (section 7). Follow AGENTS.md and the access model in section 2 exactly (only the owner changes Managers, only full users can be Managers, invited people are Members). Post a short plan first. Keep the existing design. Ask me before installing the rules-test dependencies. Verify build, lint (0 warnings) and tests, update PROJECT_STATUS.md, commit, then stop with a summary and manual test steps for two Google accounts plus one stranger account. Do not start G2 until I say "next".
```

### PHASE G2 — Task depth, assignees, activity log, My Tasks

**Deliverables**
1. Task fields in the UI: `assigneeEmail` (dropdown of the project's team), `estimateMinutes` (input like `1h 30m`), `tags`, and the task `code` on cards and the drawer.
2. **Activity log:** every change (create, status, assignee, due date, priority, estimate, edit, archive, team change) writes an `activity` entry **in the same batched write or transaction** as the change. Task drawer gets an "Activity" tab (newest first; actor, relative time, summary) and a comment box (`@email` mentions optional, stored in `mentions`). Authors can delete their own comments; managers can delete any. Help text: the log is a follow-up record, not a tamper-proof audit trail.
3. **My Tasks** (`/projects/tasks`): one view across all projects the user belongs to: "Assigned to me" by default, plus "All tasks I can see"; filters for project, status, priority, due (Today, This week, Overdue, No date), tag, assignee (managers); search; group by status or project; quick-add (project required). One listener per project, unsubscribed on unmount.
4. Board and list show assignee initials, estimates and tags; filter the board by assignee.
5. Pure helpers (activity summary builder, estimate parser/formatter, overdue/due logic) in `src/lib/projects/` with unit tests.

**Acceptance:** assign a task to B and B sees it in My Tasks; the activity shows who changed what; members cannot delete others' tasks; task creation works online and fails with a clear message offline.

**Prompt to paste**
```
next

Proceed with PHASE G2 of PHASE_G_PLAN.md (section 7). Follow AGENTS.md. Post a short plan first. Keep the existing design. No new libraries. Every task change must write its activity entry in the same batch or transaction. Add unit tests for the pure helpers. Verify build, lint (0 warnings) and tests, update PROJECT_STATUS.md, commit, then stop with a summary and manual test steps for two Google accounts. Do not start G3 until I say "next".
```

### PHASE G3 — Time tracking and Day planner

**Deliverables**
1. **Timer:** Start/Stop on a task (card menu, drawer, My Tasks). The running timer is stored in `users/{uid}/state/timer`, shown in a small persistent bar in the shell (task code, elapsed time, Stop), and survives reload and device changes. Stopping writes one `timeEntries` document (minutes rounded up, minimum 1) plus a `time` activity entry in one batch. Only one timer at a time; starting another asks to stop the first. A timer over 12 hours asks for confirmation before saving.
2. **Manual entry:** date, minutes (input like `1h 30m`), note, on any task the user can see. Edit and delete own entries (managers can edit any).
3. **Time page** (`/projects/time`): weekly timesheet grid (tasks as rows, Monday to Sunday as columns, daily and weekly totals, week stepper) plus a "Time entries" list. Members see their own; managers get a "Team" toggle.
4. **Task time summary:** logged vs estimate, with an over-estimate warning.
5. **Planner** (`/projects/planner`): a private day plan in `users/{uid}/state/planner-YYYY-MM-DD`. Pick tasks (My Tasks, due today, overdue), order them (drag with menu fallback), show total estimate against the daily capacity (setting, default 6 h), mark done, and move unfinished items to tomorrow in one tap.
6. Pure helpers (duration parsing/formatting, week bucketing, timesheet building, capacity calculation) with unit tests using fixed dates, passing under `TZ=Asia/Kolkata` and `TZ=UTC`.

**Acceptance:** start a timer, reload, it keeps running; stop it and the time shows on the timesheet and the task; a member cannot read another member's entries; a manager can; an invited (non-full) person can use the timer and planner.

**Prompt to paste**
```
next

Proceed with PHASE G3 of PHASE_G_PLAN.md (section 7). Follow AGENTS.md. Post a short plan first. Keep the existing design. No new libraries. Member time-entry queries must filter by userEmail (the rules require it). Private state goes in users/{uid}/state/* as described. Add unit tests for the pure helpers and run the suite under TZ=Asia/Kolkata and TZ=UTC. Verify build, lint (0 warnings) and tests, update PROJECT_STATUS.md, commit, then stop with a summary and manual test steps. Do not start G4 until I say "next".
```

### PHASE G4 — Inbox, Workload, Reports

**Deliverables**
1. **Inbox** (`/projects/inbox`) with an unread badge in the nav and on Home. Items are **computed on the client** from data the user can already read (no cross-user writes): newly assigned to me, due today/tomorrow, overdue, comments or mentions on tasks I own or am assigned to, status changes on my tasks by others, and being added to a project. Read state in `users/{uid}/state/inbox` (`lastSeenAt`, `dismissed`). Actions: open the task, dismiss, "Mark all read". Query activity with `createdAt > lastSeenAt` and a limit; no unbounded listeners.
2. **Workload** (`/projects/workload`, managers): per team member for a chosen week, open task estimates due that week (plus overdue) against `capacityHoursPerWeek`, with a simple bar (under, near, over), the task list, and an "unestimated tasks" count. Hand-built bars, no chart library.
3. **Reports** (`/projects/reports`): date range (this week, last week, this month, custom) and project filter; managers see all members, members see themselves. Hours by project, person and task; estimate vs actual per task; tasks completed, overdue and created in the range; CSV export. Time entries queried by date range only.
4. Home dashboard additions: inbox count, my tasks today, timer status.
5. Pure aggregation helpers with unit tests (workload, estimate vs actual, range bucketing, inbox item derivation).

**Acceptance:** B comments on A's task and A sees an Inbox item; the workload view flags B as over capacity when estimates exceed their weekly hours; report totals equal the timesheet totals for the same range.

**Prompt to paste**
```
next

Proceed with PHASE G4 of PHASE_G_PLAN.md (section 7). Follow AGENTS.md. Post a short plan first. Keep the existing design. No new libraries. The inbox must be derived on the client from readable data only (no cross-user writes) and all queries must be bounded. Add unit tests for the aggregation helpers. Verify build, lint (0 warnings) and tests, update PROJECT_STATUS.md, README.md and MOBILE_DARK_CHECKLIST.md (add the new routes), commit, then stop with a summary and manual test steps.
```

---

## 8. Owner checklist

1. **Before G1a:** export a JSON backup (Settings → Data). Finish and test the current Vercel deploy first.
2. **After G1a and G1b:** run `npm run rules:render`, paste `firestore.rules.publish` into Firebase Console → Firestore → Rules → Publish. Confirm the emails in it are the real ones.
3. Test with **three** Google accounts: A (full), B (invited member), C (stranger).
4. When adding a new full user later: add the email to `VITE_ALLOWED_EMAILS` in `.env.local` and in Vercel, run `npm run rules:render`, and publish the rules again.
5. Re-run `MOBILE_DARK_CHECKLIST.md` for the new routes on a phone.

## 9. What the free plan cannot guarantee (honest limits)

- **Activity log is client-written** (Cloud Functions need the paid plan). A determined team member could skip or alter their own log entries. It is a follow-up record, not an audit trail.
- **Members can edit any task** in their projects (by design), including its text. Only code, number and creator are protected.
- **Removing a person revokes access immediately,** but anything already cached in their browser (offline cache, downloaded CSV) cannot be wiped, and the entries they created remain in the project.
- **Reminders are in-app only.** Push or email needs the VPS (or a daily Vercel Cron digest).
- **Task creation needs a connection** (transaction); other task edits work offline.
- **Ownership transfer** is not supported. If an owner stops using the app, their projects stay with that account.
- **Spark quotas** (about 50K reads and 20K writes per day): keep listeners scoped (one per project) and queries bounded. Rule `get()` calls count as reads.
- **Vercel Hobby is for personal, non-commercial use.** If this tracks paid client work with teammates, host on Firebase Hosting (free tier, same build) or a paid Vercel plan.
- **Two email lists** (client `VITE_ALLOWED_EMAILS` and the rules) are kept in sync only by the render script and your discipline; a mismatch shows up as confusing sign-in failures, not as a security hole.

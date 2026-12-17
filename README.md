# 📚 CodeByte Leave Management Portal

A full-stack, enterprise-ready employee leave management system engineered for **CodeByte**. Features real-time Firestore synchronization, intelligent working-day calculations with Myanmar gazetted public holidays, predictive team coverage radar, CSV spreadsheet export, and official policy PDF generation.

---

## 🚀 Quick Deployment Guide (GitHub & Vercel)

> **Can I just download the whole code, upload to GitHub, and connect to Vercel?**
> 
> **YES, absolutely!** Follow the 4 simple steps below to get your app running on Vercel with automated CI/CD deployments.

---

### Step 1: Download & Prepare Your Code
1. In Google AI Studio, export or download the repository folder/zip.
2. Extract the files on your local computer.

---

### Step 2: Push to GitHub
Open your terminal in the extracted project root directory and run:

```bash
# 1. Initialize git repository
git init

# 2. Add all project files
git add .

# 3. Create your initial commit
git commit -m "feat: initial commit for CodeByte portal"

# 4. Set your main branch
git branch -M main

# 5. Link your GitHub remote repository (replace with your repo URL)
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git

# 6. Push to GitHub
git push -u origin main
```

---

### Step 3: Deploy to Vercel
1. Go to [Vercel](https://vercel.com) and log in.
2. Click **"Add New"** > **"Project"**.
3. Import your GitHub repository (`YOUR_REPOSITORY`).
4. Vercel will automatically detect the settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `./`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
5. Click **"Deploy"**. Vercel will build and deploy your application in under a minute!

> **Note on Routing:** A `vercel.json` file is already included in this repository with SPA URL rewrites (`/index.html`) so refreshing on any route works seamlessly without 404 errors.

---

### Step 4: Add Vercel Domain to Firebase Authorized Domains (CRITICAL)
For Google Sign-In and Firebase Authentication to work on your Vercel deployment:
1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select the project: `codebyteprojecttracker`.
3. Go to **Build** > **Authentication** > **Settings** tab.
4. Scroll down to **Authorized domains**.
5. Click **"Add domain"** and enter your Vercel production domain:
   - Example: `your-project-name.vercel.app`
6. Click **Save**. Google Sign-In will now authenticate seamlessly from your Vercel URL!

---

## 💻 Local Development

To run the application locally on your machine:

```bash
# 1. Install dependencies
npm install

# 2. Start Vite development server
npm run dev

# 3. Build for production
npm run build

# 4. Preview production build
npm run preview
```

The dev server will run on `http://localhost:3000`.

---

## 🌟 Key Application Features

### 🌴 1. Intelligent Leave Request System
* **Flexible Leave Types & Durations**: Supports Full Day, AM Half Day, and PM Half Day across Annual Leave (10 days/yr), Casual Leave (6 days/yr), Medical Leave (24 days/yr), Urgent Leave, and Unpaid Leave.
* **Myanmar Gazetted Public Holiday Integration**:
  - Automatically calculates net working days by excluding weekends (Saturdays & Sundays) and gazetted Myanmar public holidays (Thingyan, Waso Full Moon, Thadingyut, Tazaungdaing, Independence Day, Union Day, etc.).
* **🛡️ Team Coverage & Overlap Warning Detector**:
  - **Real-Time Overlap Detection**: Detects overlapping leave dates with other team members in real-time before submission.
  - **Capacity Threshold Alerts**: Warns users and managers if team capacity drops below 60%.
  - **60-Day Predictive Radar**: Visual timeline highlighting upcoming dates where 2+ members are scheduled away.
* **📊 Download CSV Feature for Admins**:
  - Export filtered leave history directly to a spreadsheet-ready `.csv` file compatible with Microsoft Excel, Apple Numbers, and Google Sheets.
  - Columns strictly match company audit standards: `Name`, `Leave Type`, `Start Date`, `End Date`, `Reason`, `AM/PM/Full Day`, `Working Days`.
  - Dates are automatically formatted with the day of the week and full month name (e.g. `Tuesday, September 29, 2026`).
  - Supports filtering by Employee, Leave Type, Status (Approved/Pending/Denied), Year, or Search keyword before exporting.
  - Generates UTF-8 encoded files with BOM to ensure Burmese characters and special symbols display cleanly in Excel.
* **📅 Multi-Year Audit & Annual Reset**:
  - Filter leave records across 2024, 2025, 2026, 2027, or All Time.
  - Live quota tracker with visual progress bars and annual quota warnings.
* **📄 Official CodeByte Leave Policy PDF**:
  - Built-in PDF generator creating the official document: **"CodeByte Employee Attendance, Working Hours & Leave Policy" (Doc ID: Cod/POL/01)**.
* **Log Historical Leave (Admins Only)**:
  - Backdate leave records from before application launch with automatic holiday deduction and quota checks.

---

### 👥 2. Team Management & Security
* **Multi-Admin Privilege Control**: Designated administrators can approve/reject leaves, edit submitted forms, manage team rosters, and export audit spreadsheets.
* **Persistence & Fallback**: Real-time Firebase Firestore database with offline IndexedDB persistence and automatic local storage fallback.
* **Clean UI & Responsive Design**: Built with Tailwind CSS, custom color palettes, dark mode support, and smooth micro-interactions via `motion/react`.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend Framework** | React 19, TypeScript, Vite 6 |
| **Styling & Animation** | Tailwind CSS v4, Motion (`motion/react`), Lucide React |
| **Persistence & Auth** | Firebase Firestore, Firebase Authentication, IndexedDB |
| **Document & Data Export** | jsPDF (Policy PDF Generation), Client-Side RFC-4180 CSV Engine |
| **Hosting & CI/CD** | Vercel (Production) / Google AI Studio (Prototyping) |

---

## 📄 License & Credits
Proprietary software built for **CodeByte Workspace**. All rights reserved.

## Employee directory groups (Workspace v3.1)

The Employees page now has a shared, configurable group directory. Only the three existing senior leadership email addresses remain fixed at the top of the directory. All other employees start ungrouped until an administrator creates groups and assigns them. Existing job titles are retained and remain editable; general employee titles are optional and no longer determine directory ordering. This does not change account access, administrator authorization, leave records or asset ownership.

### One-time Firestore rules setup

Before using group management, publish the new `match /team_settings/groups` block from `firestore.rules` in the Firestore Rules tab of the **codebyteprojecttracker** Firebase project (the project used in `src/firebase.ts`). If the live rules contain newer changes than this repository, merge only that new block inside `match /databases/{database}/documents { ... }`, retaining all other live rules. The block uses the existing `isSignedIn()` and `isAdmin()` helpers. GitHub/Vercel deployment does not publish Firebase security rules.

The first group operation creates `team_settings/groups` automatically. No manual database seeding or data migration is needed. This single settings document holds ordered group definitions and employee ID assignments. All changes are transactional and group management requires an online connection. Signed-in users can read the directory; only existing administrators can change groups. Group deletion clears membership references in the same transaction and never deletes an employee. Limit: 200 custom groups, 2,000 assignment entries, and up to 200 selected employees per move.

### Use

Open Employees -> Manage groups. Create groups using any unique custom name; use arrows to change their order. Select one or more non-leadership employees, choose a destination, then click Move selected. Use the directory group filter to view a subset. Rename or delete groups as needed; deleting a group moves its members to Ungrouped. To change an employee's other details, use the existing Edit action. Empty groups can be viewed in the group manager and selected in the filter.

### Verification and rollback

Run `npm install`, `npm run build`, and optionally `npx tsx --test tests/employeeGroups.test.ts` from the project folder before pushing. After deployment test the new group management as an admin and view the same directory as a regular employee. Verify that a non-admin cannot change groups and that employee/asset/leave actions still behave normally. A Git revert of this update restores the previous directory UI; the independent Firestore group settings may remain safely in place for a future re-enable. Reverting the new rules block separately will disable group access without deleting group settings.

## Workspace 4.0 — December 2026

This update builds on v3.1 employee groups. All existing Firebase collections, rules,
service implementations, leave calculations, employee records and asset workflows
are retained. No Firebase migration or rules change is required if v3.1 rules
were already published.

- Overview: role-aware shortcuts, leave balances, pending requests, equipment,
  team availability and dynamic holidays, derived from existing subscribed data.
- Ctrl/Cmd+K opens global search for pages, actions, employees and assets; asset
  results are scoped to the current user's existing inventory permissions.
- Leave history has a new read-only detail drawer with the existing edit action
  for administrators. Overview request rows open the same drawer.
- Custom cohort order supports desktop drag-and-drop using the existing Firestore
  transaction, alongside the existing up/down buttons. Membership is unchanged.
- Actual supplied logo images are retained under public/brand-source-*.webp.
  Transparent cropped bitmap versions and an image-derived favicon replace the
  old vector logo in the UI. The existing policy PDF content is retained.
- Page chunks are lazy-loaded, with hover/focus preloading, loading placeholders
  and a page-level error fallback. jsPDF loads only when a policy PDF is requested.
- Responsive sidebar, five-item mobile navigation, dialogs, tab indicators,
  reduced-motion support and saved layout density/last page preferences.

No new npm dependencies. Install and build locally before pushing:

```powershell
npm install
npm run build
npx tsx --test tests/employeeGroups.test.ts tests/workspaceOverview.test.ts
git status
git add .
git commit -m "Modernize CodeByte Workspace v4 with official branding and responsive interactions"
git push origin main
```

The offline preparation checks used TypeScript transpilation, Tailwind 4.1
compilation, nine unit tests and representative Chromium layout previews (not
an authenticated app run). Full Vite build and live Firebase verification must
be performed after extraction. Offline PWA service-worker caching, swipe gestures,
generic record undo, remembered search filters and drag-to-assign employees are
not included; existing bulk assignment remains available.

## Workspace 4.1 — Dashboard and logo hotfix

- The Overview shows automatically recorded scheduled leave (today onward),
  scoped to the team for administrators and the signed-in employee otherwise.
- Clicking the CodeByte logo returns to Overview on desktop, collapsed rail,
  mobile header and mobile drawer. The existing navigation preferences remain.
- Existing leave statuses, admin correction tools, Firestore rules, policy,
  submission logic and webhook payloads are retained. No data migration needed.
- Existing records marked Pending are still available for historical/admin
  review; the dashboard no longer presents a manual approval queue.

Extract the v4.1 patch into the existing v4.0 checkout, run `npm run build`
(and optionally `npx tsx --test tests/employeeGroups.test.ts tests/workspaceOverview.test.ts`),
then commit and push the changed files.

## Workspace 4.2 - Office availability and browser icon

This cumulative patch includes the v4.1 dashboard/automatic leave and clickable
home logo fixes. The Overview now shows today's and tomorrow's scheduled absences
at the top of the page. When tomorrow is a weekend or a shared-calendar holiday,
that closure is displayed along with the next working day's scheduled absences.
Only approved records are counted; each person is counted once per day, with AM,
PM and full-day coverage. Dates follow Asia/Yangon and the existing working-day
rules, including dynamic holiday overrides. No absence list is truncated.

The favicon uses the supplied bitmap logo in contrasting dark and light tiles.
Browser color-scheme media preferences can select the matching version; the white
symbol on a dark tile is the default fallback. Browser favicon caches may need a
new tab or refresh. No Firebase rules, backend services or dependencies change.

Extract this cumulative patch into the existing v4.0 or v4.1 checkout, run
`npm run build`, optionally run the workspace unit tests, then commit and push.

## Workspace 4.3 - Multi-day leave end dates

This cumulative patch includes all v4.1 and v4.2 fixes. Today's, tomorrow's
and next-working-day lists display `Until 29 Dec` (using each request's actual
end date) alongside the day type for requests spanning more than one working
day, including the final day. Single-day and half-day records stay compact.
The shared holiday calendar determines the working-day count. A year is shown
when the end date is in a different year. No leave records, permissions,
submission logic, Firebase rules or dependencies change.

Extract into the existing v4.0, v4.1 or v4.2 checkout, build, commit and push.

## Workspace 4.4 - Matching out-of-office panels

The Overview out-of-office panel now follows the existing Leave Requests design:
section border, icon and heading, side-by-side daily columns, full date pills,
initials, leave-category badges and multi-day end dates. Half-day AM/PM labels
and distinct employee counts remain intact, including mixed leave categories.
Narrow layouts stack the days and cards; no employee list is truncated. The
shared calendar, next working day preview, Yangon date logic, home logo and
favicon remain unchanged. No Firebase rules or dependencies change.

Extract this incremental patch into the existing v4.3 checkout, build, commit and push.

## v4.5 - Team celebrations

The dashboard now includes birthdays and work anniversaries within the next 30 calendar days, with a greeting for today's celebrations and countdowns for upcoming events. Dates use Asia/Yangon and refresh every five minutes while Overview is open, on manual refresh, and after Yangon midnight. Birthdays do not display ages. Feb 29 is observed on Feb 28 in common years. The existing leave, asset, group and notification workflows have not been changed.

### One-time birthday connection (required before live birthdays appear)

The birthday source is the existing n8n **CodeByte Birthday Roster** table (ID `Iu2e1QgXenDoE2s9`). The new `/api/celebrations` Vercel Function verifies a Firebase ID token, verified email and current active membership in `/team`, then fetches the roster server-side. Only active entries within 30 days are returned to the browser; notes, other rows and credentials are not included. The endpoint is read-only and not cached publicly. No birthday data is hard-coded in this repository. The email workflow is unchanged and does not need to be executed.

Choose ONE of the following connection options:

**Option A - scoped n8n API key (only if your n8n supports restricted API keys):**

1. In n8n, open Settings > n8n API and create a key specifically for the birthday dashboard. Restrict it to the read-only `dataTableRow:read` scope (and the appropriate project if supported). Do not use an unrestricted owner/admin API key.
2. In the Vercel CodeByte Leave Requests project, Settings > Environment Variables, add `CODEBYTE_N8N_API_KEY` with this key as the value, for Production (and Preview only if needed). Mark it sensitive if available. Never use a `VITE_` prefix; that would expose the value to browsers.
3. The API defaults to the existing n8n origin and birthday table ID. If needed, set `CODEBYTE_N8N_BASE_URL` to your HTTPS n8n origin and `CODEBYTE_BIRTHDAY_TABLE_ID` to the existing roster table ID. Use the origin, not the `/api/v1` or `/webhook` path.
4. Deploy after saving the variables (or redeploy if you already pushed).

**Option B - recommended if your n8n edition does not offer scoped API keys:**

Create a separate, read-only n8n workflow in the same project as the existing Birthday Roster. Do not edit or run the birthday email workflow. Set up a GET Webhook node with Header Auth using a new random secret, header name `X-CodeByte-Birthday-Key`, and a unique path. Configure the webhook to respond using a Respond to Webhook node. Connect it to a Data Table node (Row > Get; CodeByte Birthday Roster; Return All enabled; Always Output Data enabled), then a Code node (Run Once for All Items) with this code:

```js
return [{json:{rows:$input.all().map(i=>i.json).filter(r=>r.active===true).map(r=>({employee_name:r.employee_name,birth_month:r.birth_month,birth_day:r.birth_day,active:r.active}))}}];
```

Connect the Code node to Respond to Webhook, select Respond With JSON and set the response body to `={{ $json }}`. Publish that dedicated workflow. In Vercel, set `CODEBYTE_BIRTHDAY_WEBHOOK_URL` to its production HTTPS webhook URL and `CODEBYTE_BIRTHDAY_WEBHOOK_SECRET` to the matching secret. Redeploy. Never put the secret into GitHub, a VITE variable or a browser URL. The server prefers this webhook mode if both variables are configured. This path reads data only and has no email nodes.

Until one connection is configured, the birthday section shows a connection message, rather than an invented or stale list. Test `/api/celebrations` without logging in: it should return HTTP 401, not a roster or the SPA HTML. Then sign in and use Overview > Team celebrations > Refresh. Verify a real upcoming birthday against n8n. Do not share API keys in chat or screenshots.

### Work anniversaries

Administrators can enter a confirmed, optional Employment start date under Employees > Edit Details. The dashboard shows the anniversary and number of years of service only for active employees, starting at one completed year. No start dates were inferred from account creation timestamps, and no existing roster rows were modified. Start dates are stored as an optional field in the existing team documents and therefore follow the existing team roster read permissions (currently readable by signed-in accounts); review these permissions before entering dates if employment start dates are confidential. Dates can be cleared by the admin; offline editing of the new date field is disabled. No Firestore rules changes or migration are required for this version.

### Local verification and deployment

Extract the incremental ZIP directly into the existing project; preserve .git and local configuration. Run `npm install`, `npm run build`, and `node --test tests/celebrations.test.mjs`. The date and API tests use mocked upstream responses, not production Firebase or n8n. The API requires a Vercel deployment (plain Vite dev server does not host it). Existing dependency lockfiles are unchanged.

## v4.6 - Cohort anniversary milestones

Overview > Team celebrations now has one card per configured employee group. It shows the next annual anniversary (even beyond 30 days), years completed at that anniversary, a countdown, and all current active group members. On the anniversary date the card becomes a congratulations greeting. Dates follow the Yangon calendar and leap-day behavior used by birthdays. Birthdays retain their existing 30-day window and live n8n integration. Individual anniversaries for employees not represented by a cohort milestone are still available without duplicating cohort members.

### Configure joining dates once

Go to Employees > Manage groups. Use Set joining date / Edit joining date on any existing group, or Import cohort joining dates to paste lines in the format `Group name,YYYY-MM-DD` (one per line, matching the existing group names). Import applies the changes atomically, preserves all group IDs and memberships, and rejects unknown groups or conflicts with previously saved dates. An explicit group date stays with the group when it is renamed or its membership changes. If an explicit date has not been set, a group can use the existing confirmed employment dates only when every current active member has exactly the same start date. A blank saved group date disables that group's anniversary. Only administrators can edit these settings. No actual group dates or employee names are embedded as application data. Current membership, not individual tenure after transfers, is shown on the cohort celebration card.

Dates are optional fields inside the existing `team_settings/groups` document; existing group rules already permit the groups list. No new collections, Firestore rules, n8n setup, Vercel environment variables, or npm dependencies are required. Group dates follow the existing signed-in group read permissions. This feature is a dashboard reminder, not a new email or push-notification workflow.

### Verify and deploy

Extract the v4.6 incremental ZIP directly over v4.5, then run `npm install`, `npm run build`, `node --test tests/celebrations.test.mjs`, and `npx tsx --test tests/employeeGroups.test.ts tests/cohortAnniversaries.test.ts`. The tests cover milestone calculations, group membership, leap years, transaction transformation, and existing birthday/API behavior. Verify live group membership and the date save after deploying.

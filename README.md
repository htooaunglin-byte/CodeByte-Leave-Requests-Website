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

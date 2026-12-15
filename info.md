o4444444444444# Screenshots Information (`screenshots/`)

This file documents all **11 full-page screenshots** captured from the running **CareTransfer (Inter-Hospital Patient Referral and Admission System)** application and saved inside the [`screenshots/`](./screenshots) folder.

Every screenshot was captured at a `1680px`-wide desktop viewport with height expanded to show complete unclipped pages (all dashboard charts, all 4 form sections, full decision cards, and audit tables). Saved PNG dimensions below reflect the exported image dimensions on disk.

---

## Quick Inventory

| # | Filename | Saved Resolution | Size | Route | Signed-In Account / Role | What It Shows |
| :---: | :--- | :---: | :---: | :--- | :--- | :--- |
| **1** | [`01-login-page.png`](./screenshots/01-login-page.png) | `1024 × 658` | `36.5 KB` | `/login` | Public / Signed Out | CareTransfer Login Portal & 4 Quick Sign-In Cards |
| **2** | [`02-hospital-dashboard-incoming.png`](./screenshots/02-hospital-dashboard-incoming.png) | `1024 × 1012` | `287.3 KB` | `/` | `HOSP-001` (`CMH MZD`) | Hospital Dashboard — Left Statistics + Right Incoming Tab |
| **3** | [`03-hospital-dashboard-incoming-blinking.png`](./screenshots/03-hospital-dashboard-incoming-blinking.png) | `945 × 1024` | `361.6 KB` | `/` | `HOSP-003` (`DHQ Keil`) | Continuous Blinking Incoming Alerts & Inline Accept/Reject |
| **4** | [`04-hospital-dashboard-outgoing.png`](./screenshots/04-hospital-dashboard-outgoing.png) | `732 × 1024` | `231.0 KB` | `/` | `HOSP-001` (`CMH MZD`) | Outgoing Tab — Hospital Response Summary & Decision Banners |
| **5** | [`05-new-referral-form.png`](./screenshots/05-new-referral-form.png) | `880 × 1024` | `166.6 KB` | `/referrals/new` | `HOSP-001` (`CMH MZD`) | Complete 4-Section Structured New Patient Referral Form |
| **6** | [`06-referral-detail-admission-sheet.png`](./screenshots/06-referral-detail-admission-sheet.png) | `1024 × 918` | `235.0 KB` | `/referrals/REF-20261113-R3101A` | `HOSP-001` (`CMH MZD`) | Referral Detail, Clinical Handover, Escalation & Print Action |
| **7** | [`07-hospital-departments-management.png`](./screenshots/07-hospital-departments-management.png) | `1024 × 683` | `161.2 KB` | `/admin` | `HOSP-001` (`CMH MZD`) | My Hospital Profile, Numbered Departments & Add/Remove UI |
| **8** | [`08-hospital-audit-log.png`](./screenshots/08-hospital-audit-log.png) | `842 × 1024` | `342.1 KB` | `/admin` | `HOSP-003` (`DHQ Keil`) | Hospital-Scoped Immutable Audit Log (`22` Entries) |
| **9** | [`09-admin-network-overview.png`](./screenshots/09-admin-network-overview.png) | `617 × 1024` | `166.2 KB` | `/` | `ADM-001` (`NETWORK_ADMIN`) | Network Overview Metrics, 3 Charts & All Referrals Table |
| **10** | [`10-admin-network-console.png`](./screenshots/10-admin-network-console.png) | `1024 × 751` | `95.8 KB` | `/admin` | `ADM-001` (`NETWORK_ADMIN`) | Network Administration Console — Hospital & Department CRUD |
| **11** | [`11-admin-system-audit-log.png`](./screenshots/11-admin-system-audit-log.png) | `782 × 1024` | `171.4 KB` | `/admin` | `ADM-001` (`NETWORK_ADMIN`) | Full System-Wide Immutable Audit Log (`83` Entries) |

---

## Detailed Screenshot Breakdown

### 1. [`01-login-page.png`](./screenshots/01-login-page.png) — Sign-In Portal
- **Route & Source**: `/login` (`src/app/login/page.tsx`)
- **Resolution & Size**: `1024 × 658` (`36.5 KB`)
- **Information Captured**:
  - Top-right `Light` / `Dark` theme toggle button.
  - Branded **CareTransfer — Patient Referral & Admission Portal** sign-in card.
  - Standard credential form (`Email Address`, `Password`, and teal **Sign in** button).
  - **QUICK SIGN-IN** panel showing the 4 demo test accounts with facility logos: **CMH MZD**, **DHQ Athmuqam**, **DHQ Keil**, and **Network & Audit Admin**.

---

### 2. [`02-hospital-dashboard-incoming.png`](./screenshots/02-hospital-dashboard-incoming.png) — Hospital Dashboard (Statistics & Incoming)
- **Route & Source**: `/` (`src/app/page.tsx`)
- **Signed In As**: `CMH MZD` (`HOSP-001`, Dr. Sarah Ahmed)
- **Resolution & Size**: `1024 × 1012` (`287.3 KB`)
- **Information Captured**:
  - Top navbar (`Dashboard` active, `New Referral`, `My Hospital & Logs`, `Light` toggle, Notification bell, user badge, and `Sign out` button) plus CMH MZD hospital backdrop.
  - Top hospital banner with `HOSP-001 CMH MZD` logo and **New Patient Referral** action button.
  - **Left Column (`Statistics`)**: 4 metric cards (`Total Referrals: 12`, `Pending Review: 1`, `Accepted Cases: 10`, `High Priority: 9`), **Referrals by Urgency** bar chart (`Emergency: 5`, `Urgent: 4`, `Routine: 3`), **Referrals by Department** horizontal progress bars, and **Referral Approval Rate** donut chart (`83%`).
  - **Right Column (`Incoming (6)` tab first)**: Search and urgency/status dropdown filters above all 6 incoming referral cards (`REF-20261114-R3102B` Abdul Rauf through `REF-20261112-C1120E` Muhammad Tariq Mehmood).

---

### 3. [`03-hospital-dashboard-incoming-blinking.png`](./screenshots/03-hospital-dashboard-incoming-blinking.png) — Continuous Blinking Incoming Alert
- **Route & Source**: `/` (`src/app/page.tsx`, `src/app/globals.css`)
- **Signed In As**: `DHQ Keil` (`HOSP-003`, Dr. Ayesha Tariq)
- **Resolution & Size**: `945 × 1024` (`361.6 KB`)
- **Information Captured**:
  - Shows the active alert workflow when new unreviewed referrals are waiting at a receiving hospital:
    - Notification bell shows unread count **`5`**; `Pending Review: 2` (`2 awaiting reply`) card is outlined in rose; `Incoming (6)` tab displays a pulsing **`● 2 New`** pill.
    - Top two incoming referrals (`REF-20261115-M2103D` Amina Khatoon and `REF-20261114-H1104E` Hamza Yousaf) are highlighted with the blinking alert container, **`● NEW · PENDING ACCEPTANCE`** badges, and inline **`✓ Accept Referral`** and **`✕ Reject`** buttons.
    - Statistics show `Total Referrals: 12`, `Accepted Cases: 8`, `High Priority: 9`, and `67%` approval rate alongside DHQ Keil's facility photo background.

---

### 4. [`04-hospital-dashboard-outgoing.png`](./screenshots/04-hospital-dashboard-outgoing.png) — Outgoing Referrals & Closed-Loop Feedback
- **Route & Source**: `/` (`src/app/page.tsx`)
- **Signed In As**: `CMH MZD` (`HOSP-001`, Dr. Sarah Ahmed)
- **Resolution & Size**: `732 × 1024` (`231.0 KB`)
- **Information Captured**:
  - **Outgoing (6)** tab selected (`4✓ / 1✕`), displaying the **Hospital Response Summary** (`4 Accepted`, `1 Rejected`, `1 Pending`).
  - Demonstrates closed-loop hospital communication with color-coded decision banners on outgoing cards:
    - Emerald green **Accepted by DHQ Keil** / **Accepted by DHQ Athmuqam** banners with bed notes and responder timestamps (plus an `Escalation recorded` badge on `REF-20261116-H1106A`).
    - Amber **`Pending Acceptance`** badge on `REF-20261114-H1104E` (awaiting reply from DHQ Keil).
    - Rose red **Rejected by DHQ Athmuqam** banner on `REF-20261113-F4185B` showing the clinical capacity reason.

---

### 5. [`05-new-referral-form.png`](./screenshots/05-new-referral-form.png) — New Patient Referral Form
- **Route & Source**: `/referrals/new` (`src/app/referrals/new/page.tsx`, `src/lib/validation.ts`)
- **Signed In As**: `CMH MZD` (`HOSP-001`)
- **Resolution & Size**: `880 × 1024` (`166.6 KB`)
- **Information Captured**:
  - Full 4-section clinical handover form rendered cleanly from header to submit buttons:
    1. **Receiving Hospital & Department**: Destination hospital select (excluding own hospital), cascading department select (disabled until hospital chosen), and triage urgency.
    2. **Patient Details**: Full name, age (`0–130`), gender, emergency contact number, and optional National ID / MRN.
    3. **Clinical Presentation**: Presenting condition/provisional diagnosis, reason for referral, and vital signs & examination findings.
    4. **Pre-Referral Treatment**: Investigations performed, medications administered, procedures/interventions, clinical handover notes, `Cancel`, and **Submit Referral**.

---

### 6. [`06-referral-detail-admission-sheet.png`](./screenshots/06-referral-detail-admission-sheet.png) — Referral Detail & Admission Preparation Sheet
- **Route & Source**: `/referrals/REF-20261113-R3101A` (`src/app/referrals/[id]/page.tsx`)
- **Signed In As**: `CMH MZD` (`HOSP-001`)
- **Resolution & Size**: `1024 × 918` (`235.0 KB`)
- **Information Captured**:
  - Top toolbar with `Back to Dashboard` and **`Print Admission Sheet`** button (triggers distraction-free `@media print` bedside printout).
  - Emerald **Accepted by CMH MZD** banner showing bed assignment and responder timestamp.
  - Printable clinical sheet displaying reference `REF-20261113-R3101A` (`EMERGENCY`, `Accepted`), side-by-side **Referring Hospital** (`DHQ Keil`) and **Designated Receiving Hospital** (`CMH MZD` → `Internal Medicine & ICU`) panels with logos, **Patient** details (`Zeeshan Akram`, `42 y · Male`, `MRN-KEIL-22849`), **Clinical Presentation**, **Treatment Provided Before Referral**, and an amber **`Escalation Exception`** panel documenting HDU Bed-2 admission due to ICU isolation sterilization.

---

### 7. [`07-hospital-departments-management.png`](./screenshots/07-hospital-departments-management.png) — My Hospital & Departments
- **Route & Source**: `/admin` (`src/app/admin/page.tsx`)
- **Signed In As**: `CMH MZD` (`HOSP-001`)
- **Resolution & Size**: `1024 × 683` (`161.2 KB`)
- **Information Captured**:
  - Scoped hospital self-service console titled **My Hospital & Logs** with `My Hospital & Departments` (active) and `My Audit Log (30)` tabs.
  - Facility identity card (`HOSP-001 CMH MZD`, Dr. Sarah Ahmed, `incharge@cmhmzd.org`).
  - Numbered **Hospital Departments (5)** list (`Cardiology & CCU`, `Emergency & Trauma`, `General Surgery & Orthopedics`, `Internal Medicine & ICU`, `Neurosurgery & Stroke Care`), per-department `Remove` buttons (guarded against deleting departments with referrals), and **+ Add New Department** button.

---

### 8. [`08-hospital-audit-log.png`](./screenshots/08-hospital-audit-log.png) — My Hospital Audit Log
- **Route & Source**: `/admin` (`src/app/admin/page.tsx`, `src/lib/audit.ts`)
- **Signed In As**: `DHQ Keil` (`HOSP-003`)
- **Resolution & Size**: `842 × 1024` (`342.1 KB`)
- **Information Captured**:
  - **My Audit Log (22)** tab active with live filter box (`Filter by action, user, reference…`).
  - Displays all 22 append-only audit entries scoped strictly to `DHQ Keil` (`Time`, `Action`, `User`, `Target`, `Details`), including authentication events (`USER_SIGN_IN`, `USER_SIGN_OUT`), `NOTIFICATION_DELIVERED`, `REFERRAL_CREATED`, `REFERRAL_ACCEPTED`, `REFERRAL_REJECTED`, and amber `ESCALATION_EXCEPTION_RECORDED`.

---

### 9. [`09-admin-network-overview.png`](./screenshots/09-admin-network-overview.png) — Network Overview Dashboard
- **Route & Source**: `/` (`src/app/page.tsx`)
- **Signed In As**: `Network & Audit Administrator` (`ADM-001`, `NETWORK_ADMIN`)
- **Resolution & Size**: `617 × 1024` (`166.2 KB`)
- **Information Captured**:
  - Central oversight dashboard showing `Overview` (active) and `Network & Audit` navbar tabs plus **Manage Hospitals & Audit Log** CTA button.
  - 4 network KPI cards: `Total Network Referrals: 18`, `Emergency & Urgent: 13`, `Accepted Referrals: 13/18`, and `Escalation Exceptions: 2`.
  - 3 side-by-side analytics panels: **Referrals by Urgency** (paired Incoming/Outgoing counts: `7/7`, `6/6`, `5/5`), **Incoming by Department** top 5 bars, and **Notification Delivery Rate** (`100%` — `Delivered: 18`, `Failed: 0`).
  - Searchable/filterable **ALL NETWORK REFERRALS (18)** register table listing all network transfers with status badges, hospital logos, and `Open >` detail links.

---

### 10. [`10-admin-network-console.png`](./screenshots/10-admin-network-console.png) — Network & Audit Administration Console
- **Route & Source**: `/admin` (`src/app/admin/page.tsx`, `src/app/api/admin/route.ts`)
- **Signed In As**: `Network & Audit Administrator` (`ADM-001`, `NETWORK_ADMIN`)
- **Resolution & Size**: `1024 × 751` (`95.8 KB`)
- **Information Captured**:
  - **Network & Audit Administration** workspace showing `Hospitals & Departments` (active) and `System Audit Log (83)` tabs.
  - **`+ Add Hospital`** creation button above cards for all 3 participating hospitals (`HOSP-001 CMH MZD`, `HOSP-002 DHQ Athmuqam`, `HOSP-003 DHQ Keil`), each featuring its hospital logo, location, In-Charge email, **`Edit Account`** button, removable department chips, and inline `+ Add` department form.

---

### 11. [`11-admin-system-audit-log.png`](./screenshots/11-admin-system-audit-log.png) — System-Wide Immutable Audit Log
- **Route & Source**: `/admin` (`src/app/admin/page.tsx`, `src/lib/db.ts`)
- **Signed In As**: `Network & Audit Administrator` (`ADM-001`, `NETWORK_ADMIN`)
- **Resolution & Size**: `782 × 1024` (`171.4 KB`)
- **Information Captured**:
  - **System Audit Log (83)** tab showing network-wide append-only event records across `ADM-001` and every hospital account (`USER_SIGN_IN`, `USER_SIGN_OUT`, `REFERRAL_VIEWED`, `NOTIFICATION_RETRIED`, `NOTIFICATION_DELIVERED`, `REFERRAL_ACCEPTED`, etc.), protected against updates or deletions by SQLite triggers (`trg_audit_no_update`, `trg_audit_no_delete`).

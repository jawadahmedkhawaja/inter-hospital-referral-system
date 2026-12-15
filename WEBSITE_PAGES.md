# CareTransfer — Website Pages & Full-Screen Screenshots Directory

This document catalogs every page, tab, and role-specific view of the **CareTransfer (Inter-Hospital Patient Referral and Admission System)** web application along with its route, role scope, and verified full-screen / full-page screenshots (`1680px` widescreen desktop).

---

## Complete Page & View Index

| # | Page / View Name | Route | Role Scope | Capture Resolution | Screenshot File |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | Sign-In Portal | `/login` | Public / Unauthenticated | `1680 × 1080` | [`01-login-page.png`](./screenshots/01-login-page.png) |
| **2** | Hospital Dashboard — Statistics & Incoming Queue | `/` | `HOSPITAL_INCHARGE` | `1680 × 1661` | [`02-hospital-dashboard-incoming.png`](./screenshots/02-hospital-dashboard-incoming.png) |
| **3** | Hospital Dashboard — Blinking Pending Incoming Alert | `/` | `HOSPITAL_INCHARGE` | `1680 × 1821` | [`03-hospital-dashboard-incoming-blinking.png`](./screenshots/03-hospital-dashboard-incoming-blinking.png) |
| **4** | Hospital Dashboard — Outgoing Referrals & Responses | `/` | `HOSPITAL_INCHARGE` | `1680 × 2351` | [`04-hospital-dashboard-outgoing.png`](./screenshots/04-hospital-dashboard-outgoing.png) |
| **5** | New Patient Referral Form | `/referrals/new` | `HOSPITAL_INCHARGE` | `1680 × 1955` | [`05-new-referral-form.png`](./screenshots/05-new-referral-form.png) |
| **6** | Referral Detail & Admission Preparation Sheet | `/referrals/[id]` | `HOSPITAL_INCHARGE`, `NETWORK_ADMIN` | `1680 × 1506` | [`06-referral-detail-admission-sheet.png`](./screenshots/06-referral-detail-admission-sheet.png) |
| **7** | My Hospital & Departments Self-Service | `/admin` | `HOSPITAL_INCHARGE` | `1680 × 1120` | [`07-hospital-departments-management.png`](./screenshots/07-hospital-departments-management.png) |
| **8** | My Hospital Audit Log | `/admin` | `HOSPITAL_INCHARGE` | `1680 × 2044` | [`08-hospital-audit-log.png`](./screenshots/08-hospital-audit-log.png) |
| **9** | Network Overview Dashboard | `/` | `NETWORK_ADMIN` | `1680 × 2788` | [`09-admin-network-overview.png`](./screenshots/09-admin-network-overview.png) |
| **10** | Network & Audit Administration Console | `/admin` | `NETWORK_ADMIN` | `1680 × 1232` | [`10-admin-network-console.png`](./screenshots/10-admin-network-console.png) |
| **11** | System-Wide Immutable Audit Log | `/admin` | `NETWORK_ADMIN` | `1680 × 2200` | [`11-admin-system-audit-log.png`](./screenshots/11-admin-system-audit-log.png) |

---

## Page Showcase

### 1. Sign-In Portal (`/login`)
- **Source**: [src/app/login/page.tsx](src/app/login/page.tsx)
- **Description**: Secure login portal with email/password authentication, `Light`/`Dark` theme switcher, and Quick Sign-In demo account cards (`CMH MZD`, `DHQ Athmuqam`, `DHQ Keil`, and `Network & Audit Admin`).

![Sign-In Portal Full-Screen](./screenshots/01-login-page.png)

---

### 2. Hospital Dashboard — Statistics & Incoming Queue (`/`)
- **Source**: [src/app/page.tsx](src/app/page.tsx)
- **Description**: Side-by-side workspace showing the **Statistics** panel on the left (4 metric cards, Urgency Bar Chart, Department Workload bars, and Referral Approval Rate Donut chart) and the **Incoming** tab placed first on the right with hospital-branded visual backdrop.

![Hospital Dashboard Incoming Queue Full-Screen](./screenshots/02-hospital-dashboard-incoming.png)

---

### 3. Hospital Dashboard — Continuous Blinking Incoming Alert (`/`)
- **Source**: [src/app/page.tsx](src/app/page.tsx)
- **Description**: Demonstrates live incoming pending alert state (`DHQ Keil`): `● 2 New` glowing Incoming tab badge, `5` unread notifications in the header bell, highlighted `Pending Review: 2` counter, and continuous pulsing `.referral-pending-blink` rows with `● NEW · PENDING ACCEPTANCE` badges and inline **Accept Referral** / **Reject** buttons.

![Hospital Dashboard Blinking Incoming Alert Full-Screen](./screenshots/03-hospital-dashboard-incoming-blinking.png)

---

### 4. Hospital Dashboard — Outgoing Referrals & Response Summary (`/`)
- **Source**: [src/app/page.tsx](src/app/page.tsx)
- **Description**: Displays outgoing referrals submitted by the hospital alongside the **Hospital Response Summary** (`Accepted`, `Rejected`, `Pending`) and color-coded decision feedback banners containing acceptance notes or mandatory rejection reasons from receiving hospitals.

![Hospital Dashboard Outgoing Tab Full-Screen](./screenshots/04-hospital-dashboard-outgoing.png)

---

### 5. New Patient Referral Form (`/referrals/new`)
- **Source**: [src/app/referrals/new/page.tsx](src/app/referrals/new/page.tsx)
- **Description**: Four-section guided clinical referral form capturing Receiving Hospital & Department (preventing self-referral), Patient Details, Clinical Presentation (provisional diagnosis, reason, vitals), and Pre-Referral Treatment (investigations, medications, procedures, handover notes).

![New Patient Referral Form Full-Screen](./screenshots/05-new-referral-form.png)

---

### 6. Referral Detail & Admission Preparation Sheet (`/referrals/[id]`)
- **Source**: [src/app/referrals/[id]/page.tsx](src/app/referrals/[id]/page.tsx)
- **Description**: Complete clinical handover sheet (`REF-20261113-R3101A`) featuring the **Print Admission Sheet** action (`@media print` distraction-free printout), decision confirmation banner, Referring & Receiving hospital blocks with facility logos, Patient record, Clinical Presentation, Pre-Referral Treatment, and `Escalation Exception` log.

![Referral Detail & Admission Preparation Sheet Full-Screen](./screenshots/06-referral-detail-admission-sheet.png)

---

### 7. My Hospital & Departments (`/admin` — Hospital In-Charge View)
- **Source**: [src/app/admin/page.tsx](src/app/admin/page.tsx)
- **Description**: Scoped facility self-service panel showing hospital details, a numbered directory of active departments with guarded **Remove** actions, and an inline **+ Add New Department** control.

![My Hospital & Departments Full-Screen](./screenshots/07-hospital-departments-management.png)

---

### 8. My Hospital Audit Log (`/admin` — Hospital In-Charge View)
- **Source**: [src/app/admin/page.tsx](src/app/admin/page.tsx)
- **Description**: Searchable, immutable audit log filtered strictly to actions performed by the signed-in hospital (authentication events, referral creation, alert delivery, accept/reject decisions, and escalation records).

![My Hospital Audit Log Full-Screen](./screenshots/08-hospital-audit-log.png)

---

### 9. Network Overview Dashboard (`/` — Network & Audit Admin View)
- **Source**: [src/app/page.tsx](src/app/page.tsx)
- **Description**: System-wide oversight dashboard for `NETWORK_ADMIN` summarizing total network referrals (`18`), urgent counts, approval ratios, escalation exceptions, 3 network analytics charts (`Referrals by Urgency`, `Incoming by Department`, `Notification Delivery Rate`), and the searchable **All Network Referrals** table.

![Network Overview Dashboard Full-Screen](./screenshots/09-admin-network-overview.png)

---

### 10. Network & Audit Administration Console (`/admin` — Network Admin View)
- **Source**: [src/app/admin/page.tsx](src/app/admin/page.tsx)
- **Description**: Central governance console allowing the Network Administrator to register new hospitals (`+ Add Hospital`), edit hospital profiles, images, active status, or passwords (`Edit Account`), and manage specialty departments across all participating hospitals.

![Network & Audit Administration Console Full-Screen](./screenshots/10-admin-network-console.png)

---

### 11. System-Wide Immutable Audit Log (`/admin` — Network Admin View)
- **Source**: [src/app/admin/page.tsx](src/app/admin/page.tsx)
- **Description**: Complete append-only network audit ledger (`83` entries) protected by SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers, searchable by action, actor, hospital, or reference ID.

![System Audit Log Full-Screen](./screenshots/11-admin-system-audit-log.png)

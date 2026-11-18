# CareTransfer — Inter-Hospital Patient Referral and Admission System
## Comprehensive Presentation Deck Specification (LLM-to-PPTX Ready)

> **Instructions for LLM / PPTX Generator**:
> Generate a professional, modern clinical & software engineering PowerPoint presentation (`.pptx`) from the slide deck below.
> - **Design Theme**: Clean Healthcare Teal (`#0D9488`), Deep Slate (`#0F172A`), Soft White (`#F8FAFC`), Urgent Amber (`#D97706`), Emergency Rose (`#E11D48`).
> - **Structure**: Each `---` section represents one slide. Use the **Slide Title**, **Subtitle**, **Slide Content / Visuals / Tables**, and include the **Speaker Notes** in the PowerPoint notes pane.

---

## Slide 1: Title Slide
**Title**: CareTransfer — Inter-Hospital Patient Referral and Admission System  
**Subtitle**: Secure Electronic Clinical Handover, Designated Admission Governance & Real-Time Network Auditing  

**Content**:
- **Domain**: Healthcare Information Systems / Clinical Handover & Admission Governance
- **Architecture**: Full-Stack Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS v4) + SQLite (`node:sqlite`)
- **Compliance**: SRS v1.1 (`H-FR-01`–`H-FR-15`, `H-NFR-01`–`H-NFR-08`)
- **Live Repository**: `https://github.com/jawadahmedkhawaja/inter-hospital-referral-system.git`

**Visual**:
- Heartbeat / Clinical Shield Brand Icon (`hearth.svg` in `#0D9488`)
- Architecture badges: Next.js 15 | React 19 | TypeScript | Tailwind CSS v4 | SQLite WAL

**Speaker Notes**:
Welcome to the presentation of CareTransfer, an Inter-Hospital Patient Referral and Admission System. CareTransfer replaces fragmented, informal patient transfers between hospitals with a secure, auditable electronic referral platform that guarantees clinical handover completeness and enforces designated hospital admission obligations.

---

## Slide 2: Problem Statement & Clinical Motivation
**Title**: Why Traditional Inter-Hospital Referrals Fail  
**Subtitle**: Addressing Clinical Handover Gaps and Informal Patient Redirection  

**Content**:
- **Incomplete Pre-Referral Documentation**:
  - Patients arrive at receiving hospitals without clear records of prior vital signs, investigations, medications administered, or procedures performed.
- **Unannounced Patient Arrivals**:
  - Receiving emergency and specialty departments are not notified ahead of time to prepare beds, equipment, or specialist teams.
- **Informal Redirection ("Patient Dumping")**:
  - Referred patients are often turned away or informally redirected from one hospital to another without accountability or documented clinical justification.
- **Lack of Privacy & Auditability**:
  - Paper notes or unsecured messaging expose sensitive patient data to unauthorized parties and leave no immutable audit trail.

**Visual**:
- Two-column comparison diagram: *"Legacy Informal Transfers (Fragmented, Unannounced, Unaudited)"* vs. *"CareTransfer Workflow (Structured, Notified, Policy-Enforced, Audited)"*.

**Speaker Notes**:
In many hospital networks, inter-hospital referrals rely on paper slips or phone calls. Receiving clinicians lack vital treatment history, departments aren't prepared before the ambulance arrives, and patients risk being informally redirected between hospitals. CareTransfer directly solves these operational and clinical safety hazards.

---

## Slide 3: Solution Overview — What is CareTransfer?
**Title**: CareTransfer: End-to-End Electronic Referral & Admission Platform  
**Subtitle**: Structured Handover, Real-Time Alerts, Printable Admission Sheets & Strict Privacy  

**Content**:
1. **Structured Clinical Referral Capture**:
   - Captures patient demographics, MRN/National ID, clinical urgency (`EMERGENCY`, `URGENT`, `ROUTINE`), presenting condition, reason for referral, vitals, investigations, medications, procedures, and handover notes.
2. **Designated Receiving Hospital & Department Routing**:
   - Requires every referral to specify one active receiving hospital and destination specialty department, assigning a unique collision-checked ID (`REF-YYYYMMDD-XXXXXX`).
3. **Automated Notification & Failure Recovery**:
   - Immediately alerts the receiving hospital upon submission; preserves the saved referral even if alert delivery fails and provides one-click manual retry.
4. **Printable Admission Preparation Sheet**:
   - Dedicated `@media print` clinical layout that prints **only** the referral record and bottom generation attribution without browser headers, footers, or UI chrome.
5. **Strict Multi-Hospital Data Isolation & Append-Only Auditing**:
   - Each hospital sees only its own referrals, departments, and logs; Network Administrators oversee all hospitals, referrals, and immutable system audit records.

**Speaker Notes**:
CareTransfer provides a complete clinical workflow from the moment a referring Hospital In-Charge initiates a transfer to the moment the receiving hospital prepares for admission, prints the clinical handover sheet, or records a formal escalation exception.

---

## Slide 4: Stakeholders, User Roles & Access Model
**Title**: Role-Based Access Control & Strict Data Isolation  
**Subtitle**: Separate `Admin` and `Hospital` Entities with Scoped Visibility  

**Content**:

| Role | Database Table | Data & Log Visibility | Core Responsibilities |
| :--- | :--- | :--- | :--- |
| **Referring Hospital In-Charge** (`HOSPITAL_INCHARGE`) | `Hospital` (`HOSP-001`..`003`) | **Own Hospital Only** (Outgoing & Incoming referrals, own departments, own audit logs) | Creates patient referrals, documents pre-referral treatment, selects receiving hospital & department, retries failed notifications. |
| **Receiving Hospital In-Charge** (`HOSPITAL_INCHARGE`) | `Hospital` (`HOSP-001`..`003`) | **Own Hospital Only** (Incoming & Outgoing referrals, own departments, own audit logs) | Receives real-time notifications, reviews clinical & treatment summaries, prints admission preparation sheets, records escalation exceptions. |
| **Network & Audit Administrator** (`NETWORK_ADMIN`) | `Admin` (`ADM-001`) | **Full Network Visibility** (All hospitals, all departments, all referrals with full details, all audit logs) | Registers/edits hospitals & In-Charges, activates/deactivates hospitals, manages departments across the network, inspects full referrals & immutable audit trails. |

**Speaker Notes**:
A core architectural requirement is strict tenant isolation between hospitals combined with centralized governance. Hospital In-Charges are stored in the `Hospital` table and can never access another hospital's referrals or audit logs. Network Administrators are stored in a dedicated `Admin` table (`ADM-001`) and have full oversight across the entire hospital network.

---

## Slide 5: Mandatory Admission Policy & Clinical Governance
**Title**: Enforcing the Network Admission Policy  
**Subtitle**: Preventing Informal Redirection While Supporting Safe Clinical Escalation  

**Content**:
- **Single Designated Receiving Hospital**:
  - Every referral must target exactly one active receiving hospital (self-referrals and inactive hospitals are blocked at both UI and API layers).
- **Mandatory Receiving Notification**:
  - Receiving personnel are immediately notified and granted full access to the patient's referral and pre-referral treatment summary.
- **Obligation to Admit**:
  - The patient must be admitted at the designated hospital rather than informally redirected elsewhere.
- **Controlled Clinical Escalation Exception (`H-FR-12`)**:
  - If immediate stabilization or a documented inability to provide specialized care occurs, the **Receiving Hospital In-Charge** must record a formal **Escalation Exception Justification** (`escalation_exception_reason`, `escalation_recorded_by`, `escalation_recorded_at`), which is permanently written to the immutable `AuditLog`.

**Visual**:
- Flowchart: `Referral Submitted` -> `Receiving Hospital Notified` -> `Standard Admission Preparation & Print Sheet` OR `Documented Clinical Escalation Exception (Logged to Audit Trail)`.

**Speaker Notes**:
Rather than allowing informal redirection, CareTransfer enforces the network's admission policy directly in software. Every referral binds a designated receiving hospital. If a clinical exception arises, only the receiving hospital's In-Charge can log a formal, timestamped escalation justification that is immediately auditable by the Network Admin.

---

## Slide 6: Software Requirements Specification — Functional Requirements
**Title**: Functional Requirements (SRS v1.1: `H-FR-01` to `H-FR-15`)  
**Subtitle**: Complete Traceability from Specification to Implementation  

**Content**:

| ID | Functional Requirement | Implementation in CareTransfer |
| :--- | :--- | :--- |
| **H-FR-01** | Authenticate authorized users before granting access | `POST /api/auth/login`, `scrypt` password verification, `HMAC-SHA256` HTTP-only cookies |
| **H-FR-02** | Maintain hospital profiles and associated departments | `Hospital` & `Department` tables, Admin & Hospital self-service department management |
| **H-FR-03** | Allow authorized referring personnel to create referrals | `/referrals/new` form & `POST /api/referrals` (restricted to `HOSPITAL_INCHARGE`) |
| **H-FR-04** | Capture patient identity, condition, reason, urgency & vitals | Structured patient & clinical presentation fields stored in `Patient` and `Referral` |
| **H-FR-05** | Record pre-referral investigations, medications, procedures & notes | Dedicated treatment summary fields required prior to referral acceptance |
| **H-FR-06** | Require designated receiving hospital and destination department | Cascading hospital -> department selector; blocks self-referral & mismatched departments |
| **H-FR-07** | Validate required fields before accepting submission | Shared `validateReferralInput()` on both client and server |
| **H-FR-08** | Assign unique reference number for identification | Collision-checked `REF-YYYYMMDD-XXXXXX` generator |
| **H-FR-09** | Make referral available to receiving hospital personnel | Incoming referral queue & full detail sheet at `/referrals/[id]` |
| **H-FR-10** | Notify designated receiving hospital on submission | `dispatchReferralNotification()` & live unread badge in `Navbar` |
| **H-FR-11** | Prevent unauthorized hospitals from accessing referral info | SQL & API scope checks (`referring_hospital_id` / `receiving_hospital_id` / `NETWORK_ADMIN`) |
| **H-FR-12** | Enforce obligation to admit & record escalation exceptions | `PATCH /api/referrals/[id]` (`RECORD_ESCALATION`) restricted to receiving hospital |
| **H-FR-13** | Provide referral & treatment summary for admission preparation | Comprehensive clinical view + one-click `@media print` admission sheet |
| **H-FR-14** | Maintain audit record of creation, access & admin changes | Append-only `AuditLog` table protected by SQLite `BEFORE UPDATE/DELETE` triggers |
| **H-FR-15** | Allow administrator to manage accounts and permissions | `/admin` console & `/api/admin` for hospital registration, editing, and status toggling |

**Speaker Notes**:
All 15 functional requirements from SRS v1.1 are fully implemented and verified across the database, API routes, and user interface.

---

## Slide 7: Non-Functional Requirements (SRS v1.1)
**Title**: Non-Functional Requirements (`H-NFR-01` to `H-NFR-08`)  
**Subtitle**: Security, Confidentiality, Integrity, Reliability & Usability  

**Content**:
- **H-NFR-01 — Security**:
  - Role-based authentication (`HOSPITAL_INCHARGE` vs. `NETWORK_ADMIN`), `scrypt` salted password hashes, `HMAC-SHA256` signed HTTP-only cookies.
- **H-NFR-02 — Confidentiality**:
  - Strict API-level isolation ensures hospitals can only read their own referrals, departments, and audit logs.
- **H-NFR-03 — Integrity**:
  - Referrals are immutable in core clinical content once submitted; `AuditLog` has SQLite triggers blocking any `UPDATE` or `DELETE`.
- **H-NFR-04 & H-NFR-07 — Reliability & Availability**:
  - Transactional referral persistence (`BEGIN` / `COMMIT` / `ROLLBACK`). Notification failures (`[SIMULATE_NOTIFY_FAIL]`) never roll back a saved referral and report HTTP `201` with `notificationDelivered: false` + manual retry button.
- **H-NFR-05 — Usability**:
  - Clean clinical UI with Light/Dark theme support, skeleton loaders across all views, search/filter bars, and zero clutter.
- **H-NFR-06 — Auditability**:
  - Every login, logout, referral submission, referral view, notification failure/retry, escalation exception, and admin action is logged with actor identity and timestamp.
- **H-NFR-08 — Maintainability**:
  - Configurable hospitals, In-Charges, and numbered department lists with instant add/remove support.

**Speaker Notes**:
Beyond functional features, CareTransfer satisfies all 8 non-functional requirements—guaranteeing cryptographic session security, database transactional integrity, graceful notification failure handling, and full auditability.

---

## Slide 8: System Architecture & Technology Stack
**Title**: Modern Full-Stack Architecture  
**Subtitle**: Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4 & Built-In SQLite  

**Content**:
- **Frontend Layer (Client Components)**:
  - **Next.js 15 App Router & React 19**: Responsive views (`/login`, `/`, `/referrals/new`, `/referrals/[id]`, `/admin`).
  - **Tailwind CSS v4**: Custom Light & Dark theme support (`ThemeToggle`), shimmer skeleton loaders, and isolated `@media print` stylesheet.
  - **Interactive Charts (`ReferralCharts.tsx`)**: Real-time visual breakdown of urgency distribution, department load, and notification delivery rate.
- **API & Business Logic Layer (Server Route Handlers)**:
  - `/api/auth/*`: Login, Logout, and Session discovery.
  - `/api/referrals` & `/api/referrals/[id]`: Scoped queries, transactional creation, view auditing, notification retry, and escalation recording.
  - `/api/notifications`: Polling and read-state updates for receiving hospitals.
  - `/api/admin`: Hospital CRUD, activation toggle, and department management.
- **Persistence Layer (`node:sqlite` `DatabaseSync`)**:
  - Zero-dependency native Node 22+ SQLite engine in WAL mode with foreign keys and immutability triggers.
  - **Cloud/Vercel Ready**: Automatically uses `./data/hospital_referral.db` locally and seamlessly falls back to `os.tmpdir()` (`/tmp/hospital_referral.db`) with automatic seeding on serverless read-only filesystems.

**Speaker Notes**:
CareTransfer is built on Next.js 15 and React 19 with TypeScript and Tailwind CSS v4. For zero-friction local execution and cloud deployment on Vercel, it uses Node.js's built-in `node:sqlite` engine with automatic serverless `/tmp` fallback and deterministic seeding.

---

## Slide 9: End-to-End Referral Sequence Diagram
**Title**: UML Sequence Diagram — Patient Referral & Notification Flow  
**Subtitle**: Interaction Between Referring In-Charge, System API, Database & Receiving Hospital  

**Content**:
```mermaid
sequenceDiagram
    autonumber
    actor RefHosp as Referring Hospital In-Charge
    participant UI as CareTransfer Web UI
    participant API as Next.js API (/api/referrals)
    participant DB as SQLite Database (WAL)
    actor RecHosp as Receiving Hospital In-Charge

    RefHosp->>UI: Fill Patient, Clinical, Treatment & Destination Form
    UI->>UI: Client Validation (validateReferralInput)
    UI->>API: POST /api/referrals
    API->>API: Verify Session Cookie & Server Validation
    API->>DB: BEGIN TRANSACTION (Insert Patient + Insert Referral + Write AuditLog)
    DB-->>API: COMMIT (REF-YYYYMMDD-XXXXXX saved)
    API->>DB: dispatchReferralNotification() -> Insert Notification + AuditLog
    alt Notification Delivered
        API-->>UI: 201 Created (notificationDelivered: true)
        RecHosp->>UI: Sees Unread Notification Badge & Opens /referrals/[id]
        RecHosp->>UI: Clicks Print Referral Sheet (Generates Clean Clinical Printout)
    else Notification Delivery Failed
        API-->>UI: 201 Created (notificationDelivered: false + warning)
        RefHosp->>UI: Clicks "Retry Notification" (PATCH /api/referrals/[id])
    end
```

**Speaker Notes**:
This sequence diagram illustrates the transactional boundary during referral submission. First, the patient, referral, and creation audit log are committed atomically. Second, the notification service dispatches the alert to the receiving hospital. Even if notification delivery fails, the referral record is safely persisted and can be retried with a single click.

---

## Slide 10: Domain Model & UML Class Diagram
**Title**: UML Class Diagram & Entity Relationships  
**Subtitle**: 7 Core Entities Modeling Governance, Clinical Handover & Auditing  

**Content**:
- **`Admin` (`1` -> `0..*` `Hospital`, `AuditLog`)**:
  - Dedicated table for Network & Audit Administrators (`admin_id`, `admin_name`, `admin_email`, `password_hash`, `is_active`).
- **`Hospital` (`1` -> `1..*` `Department`, `0..*` `Referral`)**:
  - Represents each hospital in the network and its In-Charge credentials (`hospital_id`, `hospital_name`, `hospital_location`, `incharge`, `incharge_email`, `is_active`).
- **`Department` (`dept_id`, `dept_name`, `hospital_id`)**:
  - Specialty units belonging to a specific hospital (e.g., Cardiology, Trauma & Emergency, Burn Unit).
- **`Patient` (`patient_id`, `patient_name`, `age`, `gender`, `contact_number`, `national_id_or_mrn`)**:
  - Demographics and MRN/CNIC of the referred patient.
- **`Referral` (`referral_id`, `urgency`, `presenting_condition`, `referral_reason`, `clinical_details`, `investigations_done`, `medications_given`, `procedures_performed`, `clinical_notes`, `escalation_*`)**:
  - Core clinical handover record linking `Patient`, `referring_hospital_id`, `receiving_hospital_id`, and `destination_department_id`.
- **`Notification` (`notification_id`, `referral_id`, `receiving_hospital_id`, `delivery_status`, `is_read`)**:
  - Real-time alert state (`DELIVERED` or `FAILED`).
- **`AuditLog` (`audit_id`, `action`, `actor_hospital_id`, `actor_incharge`, `target_id`, `details`, `created_at`)**:
  - Immutable system-wide security and clinical activity log.

**Speaker Notes**:
The domain model cleanly separates administrative accounts (`Admin`) from clinical facilities (`Hospital`), links every `Department` to its owning `Hospital`, and connects each `Referral` to its `Patient`, referring and receiving hospitals, `Notification` record, and `AuditLog` trail.

---

## Slide 11: Database Schema & Immutability Triggers
**Title**: Relational Schema & Cryptographic / Database Integrity  
**Subtitle**: SQLite Foreign Keys, Indexes & Append-Only Audit Triggers  

**Content**:
- **7 Normalized Tables**:
  1. `Admin` (`admin_id` PK, `admin_email` UNIQUE)
  2. `Hospital` (`hospital_id` PK, `incharge_email` UNIQUE)
  3. `Department` (`dept_id` PK, `hospital_id` FK -> `Hospital`, UNIQUE `(hospital_id, dept_name)`)
  4. `Patient` (`patient_id` PK)
  5. `Referral` (`referral_id` PK, `CHECK (referring_hospital_id <> receiving_hospital_id)`)
  6. `Notification` (`notification_id` PK, `referral_id` FK -> `Referral`)
  7. `AuditLog` (`audit_id` PK)
- **Database-Enforced Security Invariants**:
  - **Self-Referral Prevention**: SQL `CHECK (referring_hospital_id <> receiving_hospital_id)` constraint prevents any hospital from referring a patient to itself.
  - **Append-Only Audit Log Triggers**:
    ```sql
    CREATE TRIGGER trg_audit_no_update BEFORE UPDATE ON AuditLog
    BEGIN SELECT RAISE(ABORT, 'AuditLog records are immutable and cannot be updated.'); END;

    CREATE TRIGGER trg_audit_no_delete BEFORE DELETE ON AuditLog
    BEGIN SELECT RAISE(ABORT, 'AuditLog records are immutable and cannot be deleted.'); END;
    ```

**Speaker Notes**:
Security rules are enforced not only in application code, but directly inside the SQLite engine. A `CHECK` constraint prevents self-referrals at the database level, and `BEFORE UPDATE` and `BEFORE DELETE` triggers make it impossible to tamper with or erase audit logs.

---

## Slide 12: UI Walkthrough 1 — Authentication & Quick Demo Portal
**Title**: Authentication Portal & Instant Role Switching  
**Subtitle**: Secure Sign-In with One-Click Demo Accounts & Light/Dark Theme Toggle  

**Content**:
- **Email & Password Authentication (`/login`)**:
  - Authenticates against `Admin` first, then `Hospital`.
  - Verifies active status (`is_active === 1`) and `scrypt` password hash with constant-time comparison (`crypto.timingSafeEqual`).
- **One-Click Demo Account Cards (With Hospital Photo Logos)**:
  - **3 Hospital In-Charge Accounts**:
    - `HOSP-001`: **CMH MZD** — Muzaffarabad, AJK (`incharge@cmhmzd.org`)
    - `HOSP-002`: **DHQ Athmuqam** — Athmuqam, District Neelum AJK (`incharge@dhqathmuqam.org`)
    - `HOSP-003`: **DHQ Keil** — Keil, District Neelum AJK (`incharge@dhqkeil.org`)
  - **1 Network & Audit Admin Account**:
    - `ADM-001`: Network & Audit Administrator (`admin@referralnet.org`)
- **Smooth Session & Branding**:
  - Large, accessible login card (`max-w-xl`), generous inputs/buttons, and hospital-specific photo backgrounds & logos across every authenticated hospital page.

**Speaker Notes**:
The sign-in page provides both standard credential login and instant one-click demo buttons for all three AJK hospitals and the Network Administrator, making live evaluation and grading effortless.

---

## Slide 13: UI Walkthrough 2 — Clinical Dashboard & Interactive Analytics
**Title**: Scoped Clinical Dashboard & Real-Time Analytics  
**Subtitle**: Instant Situational Awareness for Hospital In-Charges and Network Admins  

**Content**:
- **KPI Summary Cards**:
  - Displays **Incoming Referrals (To Admit)**, **Emergency Priority Count**, **Outgoing Referrals**, and **Failed Notifications Requiring Retry** (or network-wide totals for Admin).
- **3 Interactive Visual Charts (`ReferralCharts.tsx`)**:
  1. **Referrals by Urgency**: Horizontal bar distribution of `EMERGENCY`, `URGENT`, and `ROUTINE` cases with percentages.
  2. **Incoming by Destination Department**: Top 5 specialty departments receiving referrals with comparative load bars.
  3. **Notification Delivery Rate**: SVG Donut chart showing `DELIVERED` vs. `FAILED` percentage and emergency share.
- **Filterable Referral Register**:
  - Switch between **Incoming (To Admit)** and **Outgoing (Referred Out)** tabs (or full **Network Referral Register** for Admin).
  - Real-time search by Reference ID, Patient Name, Condition, Hospital, or Department, plus Urgency filter pills.

**Speaker Notes**:
Every logged-in user immediately sees rich visual analytics tailored to their scope. Hospital In-Charges see charts computed strictly from their own incoming and outgoing referrals, while the Network Administrator sees aggregated analytics and can open any referral across the entire network.

---

## Slide 14: UI Walkthrough 3 — Structured Referral Creation & Validation
**Title**: Structured Patient Referral Submission (`/referrals/new`)  
**Subtitle**: Capturing Complete Demographics, Clinical Presentation & Pre-Referral Treatment  

**Content**:
- **Section 1 — Patient Identifying Information**:
  - Full Name (required), Age `0–130` (required), Gender (required), Contact Number, National ID / MRN.
- **Section 2 — Designated Receiving Hospital & Department**:
  - Dynamic dropdown of active partner hospitals (automatically excludes the referring hospital).
  - Cascading dropdown of departments belonging specifically to the selected receiving hospital.
  - Clinical Urgency selector (`ROUTINE`, `URGENT`, `EMERGENCY`).
- **Section 3 — Clinical Presentation & Pre-Referral Treatment Summary**:
  - Presenting Condition, Reason for Referral, and Vital Signs & Examination Findings (all required).
  - Investigations Performed, Medications Administered, Procedures Performed, and Clinical Handover Notes (requires at least one treatment summary entry).
- **Built-In Notification Failure Simulation**:
  - Checkbox to append `[SIMULATE_NOTIFY_FAIL]` to test `H-NFR-04` and `H-NFR-07` resilience and retry workflows during live demos.

**Speaker Notes**:
The referral creation workflow guides the clinician through four clear sections and validates every required field on both the client and server before generating a unique `REF-YYYYMMDD-XXXXXX` identifier.

---

## Slide 15: UI Walkthrough 4 — Referral Sheet, Print Layout & Escalation
**Title**: Clinical Handover Sheet & Dedicated Print Formatting (`/referrals/[id]`)  
**Subtitle**: Clean Admission Preparation Printout & Formal Escalation Recording  

**Content**:
- **Comprehensive Clinical View**:
  - Displays referral reference ID, urgency badge, submission timestamp, Designated Receiving Hospital & Department banner, Patient Demographics card, Referring vs. Receiving Hospital cards, Clinical Presentation, and 4-panel Pre-Referral Treatment grid.
- **Dedicated Print Styling (`@media print`)**:
  - Clicking **Print Referral Sheet** hides the navbar, buttons, and screen chrome.
  - Uses `@page { size: auto; margin: 0mm; }` with zero `<header>` or `<footer>` browser artifacts so **only** `.print-container` is printed in crisp black-on-white clinical format.
  - **Bottom Print Generation Attribution**: Prints a clean block at the bottom of the referral sheet showing:
    - **Generated By**: User Name & Role
    - **Hospital**: User's Hospital / Administration Name
    - **Date & Time**: Exact timestamp captured when Print was clicked
- **Action Controls**:
  - **Retry Notification** button (if notification delivery failed).
  - **Record Escalation Exception** modal for the Receiving Hospital In-Charge to document clinical exceptions.

**Speaker Notes**:
When a receiving hospital prepares for a patient's arrival, clicking "Print Referral Sheet" produces a clean, single-sheet clinical document containing only the referral details and a bottom attribution block showing who printed it, from which hospital, and at what exact date and time.

---

## Slide 16: UI Walkthrough 5 — Self-Service Hospital Profile vs. Network Admin Console
**Title**: Hospital Self-Service & Network Administration (`/admin`)  
**Subtitle**: Role-Appropriate Governance and Scoped Audit Trails  

**Content**:
- **For Hospital In-Charges (`My Hospital & Departments`)**:
  - Views **only their own hospital profile** and In-Charge details.
  - Displays a numbered list of all departments currently in their hospital with a **Remove** button next to each department.
  - Features a **"+ Add New Department"** button at the very end of the department list that expands an inline form to add a new specialty department.
  - Views **only their own hospital's Audit Log** (`Audit Log` tab).
- **For Network & Audit Administrators (`Network & Audit Administration`)**:
  - Views and edits **all hospitals** (`HOSP-001`..`HOSP-003`), adds new hospitals with custom logos, toggles active/deactivated status, and manages departments for any hospital.
  - Inspects the **All Network Referrals (Full Details)** tab with direct **Open** links to view and print any referral sheet.
  - Audits the complete **System-Wide Immutable Audit Log** across all hospitals and administrative actions.

**Speaker Notes**:
The `/admin` route adapts dynamically to the user's role. Hospital In-Charges manage their own hospital's department list with an intuitive "+ Add New Department" button at the end of their list and inspect their own hospital's logs. Network Admins oversee every hospital, every department, every referral, and every audit log entry across the network.

---

## Slide 17: Rich Seeded Dataset & Live Verification Scenarios
**Title**: Pre-Seeded Multi-Hospital Dataset & Demo Scenarios  
**Subtitle**: Ready-to-Run Database with 3 AJK Hospitals, 13 Departments & 18 Clinical Referrals  

**Content**:
- **Comprehensive Seed Data (`src/lib/db.ts` & `npm run db:seed`)**:
  - **1 Network Admin (`ADM-001`)** + **3 Active Hospitals (`HOSP-001`: CMH MZD, `HOSP-002`: DHQ Athmuqam, `HOSP-003`: DHQ Keil)** across 13 specialty departments.
  - **18 Realistic Patients & 18 Referrals**:
    - Balanced so **every hospital has 6 Incoming and 6 Outgoing referrals** across `EMERGENCY`, `URGENT`, and `ROUTINE` priorities.
    - Includes **2 Failed Notifications** to demonstrate alert retry and **2 Recorded Escalation Exceptions** to demonstrate policy compliance.
  - **Immutable Audit Log Entries** covering logins, submissions, views, alert failures, and escalations.
- **5-Step Live Demo Checklist**:
  1. Sign in as **CMH MZD (`HOSP-001`)** -> Inspect large-type dashboard charts & submit a new referral to **DHQ Athmuqam (`HOSP-002`)**.
  2. Test failed notification retry workflow on pending alerts.
  3. Sign in as **DHQ Athmuqam (`HOSP-002`)** -> Open unread notification -> Click **Print Admission Sheet**.
  4. Open **My Hospital & Departments** -> Click **+ Add New Department** at the bottom of the department list.
  5. Sign in as **Network Admin (`ADM-001`)** -> Inspect all hospitals (`CMH MZD`, `DHQ Athmuqam`, `DHQ Keil`), full network referrals, and the immutable system audit log.

**Speaker Notes**:
To make testing and demonstration immediate, the database seeds 18 realistic clinical referrals across CMH MZD, DHQ Athmuqam, and DHQ Keil—6 incoming and 6 outgoing for every hospital—along with failed notifications and escalation exceptions so every chart and table is richly populated out of the box.

---

## Slide 18: Conclusion & Summary
**Title**: Conclusion — Safer, Accountable Inter-Hospital Patient Transfers  
**Subtitle**: Full SRS v1.1 Compliance, Clinical Usability & Production-Ready Engineering  

**Content**:
- **Clinical Impact**:
  - Eliminates unannounced patient arrivals and incomplete treatment handovers.
  - Enforces designated receiving hospital accountability while providing a formal, audited path for clinical escalation exceptions.
- **Technical Excellence**:
  - **Strict Multi-Tenant Isolation**: Hospitals only ever see their own referrals, departments, and logs; Network Admin has complete visibility.
  - **Cryptographic & Database Integrity**: `scrypt` password hashing, `HMAC-SHA256` cookies, transactional writes, and SQLite immutability triggers.
  - **Polished User Experience**: Responsive Tailwind v4 UI, Light/Dark mode, skeleton loaders, interactive charts, and zero-clutter `@media print` admission sheets.

**Visual**:
- Summary badges: `15/15 Functional Requirements` | `8/8 Non-Functional Requirements` | `7 Normalized SQLite Tables` | `Zero External DB Dependencies`

**Speaker Notes**:
Thank you! CareTransfer delivers a complete, secure, and clinically practical solution for inter-hospital patient referral and admission governance. We are happy to take questions or walk through a live demonstration of the application.

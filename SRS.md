# Software Requirements Specification (SRS)
## CareTransfer — Inter-Hospital Patient Referral and Admission System

**Project Name:** CareTransfer (Inter-Hospital Patient Referral and Admission System)  
**Target Domain:** Healthcare Coordination & Patient Handover Web Application  

---

## Table of Contents

1. [Introduction](#1-introduction)
   - [1.1 Purpose](#11-purpose)
   - [1.2 How Requirements Are Written](#12-how-requirements-are-written)
   - [1.3 Who Should Read This Document](#13-who-should-read-this-document)
   - [1.4 What the Project Covers (Scope)](#14-what-the-project-covers-scope)
   - [1.5 Simple Glossary of Terms](#15-simple-glossary-of-terms)
   - [1.6 References](#16-references)
2. [Overall System Overview](#2-overall-system-overview)
   - [2.1 Why the System Is Needed](#21-why-the-system-is-needed)
   - [2.2 Main Features Summary](#22-main-features-summary)
   - [2.3 System Users and Their Roles](#23-system-users-and-their-roles)
   - [2.4 Technical Environment](#24-technical-environment)
   - [2.5 Important Rules and Limits](#25-important-rules-and-limits)
   - [2.6 Basic Assumptions](#26-basic-assumptions)
3. [Detailed System Features (Functional Requirements)](#3-detailed-system-features-functional-requirements)
   - [3.1 Sign-In and Account Access](#31-sign-in-and-account-access)
   - [3.2 Managing Hospitals and Departments](#32-managing-hospitals-and-departments)
   - [3.3 Creating and Checking a New Referral](#33-creating-and-checking-a-new-referral)
   - [3.4 Instant Alerts, Blinking Reminders, and Retries](#34-instant-alerts-blinking-reminders-and-retries)
   - [3.5 Accepting, Rejecting, and Informing the Sending Hospital](#35-accepting-rejecting-and-informing-the-sending-hospital)
   - [3.6 Printing a Clean Admission Sheet](#36-printing-a-clean-admission-sheet)
   - [3.7 Recording Special Clinical Exceptions](#37-recording-special-clinical-exceptions)
   - [3.8 Permanent Activity Log and Privacy Rules](#38-permanent-activity-log-and-privacy-rules)
   - [3.9 Hospital Transfer Policy Rules](#39-hospital-transfer-policy-rules)
4. [Screens, Devices, and Connections (External Interfaces)](#4-screens-devices-and-connections-external-interfaces)
   - [4.1 Website Screens (User Interfaces)](#41-website-screens-user-interfaces)
   - [4.2 Devices and Printers (Hardware)](#42-devices-and-printers-hardware)
   - [4.3 Server Connections (API Routes)](#43-server-connections-api-routes)
   - [4.4 Automatic Refresh and Login Cookies](#44-automatic-refresh-and-login-cookies)
5. [Quality and Safety Rules (Non-Functional Requirements)](#5-quality-and-safety-rules-non-functional-requirements)
   - [5.1 Password and Login Security](#51-password-and-login-security)
   - [5.2 Hospital Privacy Rules](#52-hospital-privacy-rules)
   - [5.3 Safe All-or-Nothing Data Saving](#53-safe-all-or-nothing-data-saving)
   - [5.4 Reliable Alerts Even During Network Problems](#54-reliable-alerts-even-during-network-problems)
   - [5.5 Easy-to-Use Design and Accessibility](#55-easy-to-use-design-and-accessibility)
   - [5.6 Easy Updates Without Changing Code](#56-easy-updates-without-changing-code)
   - [5.7 Works Across Different Servers](#57-works-across-different-servers)
6. [System Diagrams and Visual Models](#6-system-diagrams-and-visual-models)
   - [6.1 Context Diagram (Big Picture / DFD Level 0)](#61-context-diagram-big-picture--dfd-level-0)
   - [6.2 Data Flow Diagram (Step-by-Step Flow / DFD Level 1)](#62-data-flow-diagram-step-by-step-flow--dfd-level-1)
   - [6.3 Use Case Diagram (Who Can Do What)](#63-use-case-diagram-who-can-do-what)
   - [6.4 System Architecture Diagram (How the App Is Built)](#64-system-architecture-diagram-how-the-app-is-built)
   - [6.5 Website Screen Flow Diagram](#65-website-screen-flow-diagram)
   - [6.6 Database Design — Entity-Relationship Diagram (ERD)](#66-database-design--entity-relationship-diagram-erd)
   - [6.7 Software Structure — UML Class Diagram](#67-software-structure--uml-class-diagram)
   - [6.8 Step-by-Step Interaction — UML Sequence Diagrams](#68-step-by-step-interaction--uml-sequence-diagrams)
   - [6.9 Transfer Decision Flow — UML Activity Diagram](#69-transfer-decision-flow--uml-activity-diagram)
   - [6.10 Referral Status Lifecycle — State Transition Diagram](#610-referral-status-lifecycle--state-transition-diagram)

---

## 1. Introduction

### 1.1 Purpose
This document explains how **CareTransfer** (an **Inter-Hospital Patient Referral and Admission System**) works. It describes what the website lets users do, the safety and privacy rules it enforces, how the database is organized, and how different screens work together. It is written in clear, simple English so both teachers/evaluators and developers can understand the whole system easily.

### 1.2 How Requirements Are Written
- **`FR-01`, `FR-02`, ...** describe **what the website must do** (Functional Requirements).
- **`NFR-01`, `NFR-02`, ...** describe **how safe, fast, private, and reliable** the website must be (Non-Functional Requirements).
- All diagrams in Section 6 use clear visual charts to show data flow, user actions, screens, and database tables.

### 1.3 Who Should Read This Document
- **Supervisors & Reviewers**: To review the project plan, workflows, and diagrams.
- **Developers**: To build, maintain, or update the website screens, server routes, and database tables.
- **Testers**: To check that every form validation, privacy lock, and alert works properly.
- **Hospital Staff & Administrators**: To understand how doctors send, review, approve, and print patient transfers.

### 1.4 What the Project Covers (Scope)
**CareTransfer** is a web platform that connects hospitals in a network—such as small clinics, local district hospitals, and large specialist centers—so they can transfer sick patients safely.

Instead of relying on handwritten paper slips and unanswered phone calls, hospitals use a **two-way digital transfer process**:
1. The sending hospital fills out an online form with the patient's details, vital signs, lab results, medicines given, and destination hospital department.
2. The receiving hospital sees a bright blinking alert right at the top of its screen.
3. The receiving hospital either **Accepts** the transfer (confirming the bed) or **Rejects** it (and must write a medical reason why).
4. The sending hospital sees the answer immediately on its own screen, and the receiving ward can print a clean paper summary sheet with one click.

The system is designed for **any group of hospitals**. Any hospital names pre-loaded in the database are sample test facilities used only for testing and demonstration.

### 1.5 Simple Glossary of Terms

| Word / Short Form | Simple Meaning |
| :--- | :--- |
| **CareTransfer** | The name of our patient referral and admission web application. |
| **Sending Hospital** | The hospital currently treating the patient that needs to transfer them elsewhere (also called *Referring Hospital*). |
| **Receiving Hospital** | The destination hospital being asked to admit and treat the patient. |
| **Hospital In-Charge** | The doctor, charge nurse, or officer who manages referrals for their hospital. |
| **Network & Audit Admin** | The central administrator who oversees all hospitals in the network and reviews activity logs. |
| **MRN** | Medical Record Number (a patient's hospital file number). |
| **Two-Way Transfer Loop** | A transfer where the sending hospital always gets back a clear Accepted or Rejected reply instead of being left uninformed. |
| **ERD** | Entity-Relationship Diagram — a chart showing all database tables and how they connect. |
| **DFD** | Data Flow Diagram — a chart showing where information comes from, how it is processed, and where it is saved. |
| **UML** | Unified Modeling Language — standard diagrams (Use Case, Class, Sequence, Activity, State) used in software engineering documentation. |
| **Activity Log (`AuditLog`)** | A permanent history table that saves every login, referral, and decision with the user's name and exact time. |

### 1.6 References
1. Standard Software Requirements Documentation practices (clear functional and quality rules).
2. Next.js 15 and React 19 documentation for website pages and server routes.
3. SQLite database documentation for relational tables, rules, and triggers.
4. CareTransfer project code files (`src/lib/db.ts`, `src/lib/validation.ts`, `src/app/api/**`, `src/app/page.tsx`).

---

## 2. Overall System Overview

### 2.1 Why the System Is Needed
In many hospitals today, patient transfers still depend on handwritten notes, phone calls, or personal messages. Paper notes can be hard to read or miss vital medicines already given. Receiving emergency rooms often have no warning that an ambulance is coming, and sending doctors do not get confirmation of whether the patient was admitted.

**CareTransfer** fixes this by sitting cleanly in the middle as a shared, browser-based portal that works for all hospitals in a network while keeping each hospital's private data separate.

### 2.2 Main Features Summary
1. **Safe Sign-In**: Doctors and administrators log in with email and password protection that keeps them signed in securely for 12 hours.
2. **Side-by-Side Hospital Dashboard**: Shows hospital statistics and charts on the left, and **Incoming** and **Outgoing** referral lists on the right.
3. **Guided 4-Part Referral Form**: Checks every field carefully so no patient details, vital signs, or prior medicines are left out.
4. **Unmissable Blinking Alerts**: Pending incoming referrals flash continuously at the top of the receiving hospital's list until a doctor accepts or rejects them.
5. **Clear Accept / Reject Replies**: When the receiving hospital accepts or rejects (with a required reason), the sending hospital immediately sees a green or red status card in its **Outgoing** tab.
6. **Clean Printable Admission Sheet**: Hides menus, background images, and website buttons when printing so wards get a clean black-and-white sheet for the patient's bedside clipboard.
7. **Special Medical Exception Notes**: Allows the receiving hospital to record an official explanation if urgent emergency circumstances require changing the usual admission steps.
8. **Self-Service Departments & Permanent Logs**: Hospitals can manage their own department list, while a central administrator manages hospitals and views the permanent network activity log.

### 2.3 System Users and Their Roles

| User Role | Who They Are | What They Can See | Main Tasks |
| :--- | :--- | :--- | :--- |
| **Sending Hospital In-Charge** (`HOSPITAL_INCHARGE`) | Duty doctor or ER officer sending a patient out | Only their own hospital's outgoing and incoming referrals | Creates new patient referrals, checks whether referrals were accepted or rejected, and retries alerts if needed. |
| **Receiving Hospital In-Charge** (`HOSPITAL_INCHARGE`) | Doctor or ward officer receiving a patient | Only their own hospital's incoming and outgoing referrals | Watches blinking incoming alerts, reviews patient treatment notes, clicks Accept or Reject, prints admission sheets, and manages own departments. |
| **Network & Audit Administrator** (`NETWORK_ADMIN`) | Central health authority manager | System-wide overview of all hospitals and logs | Adds new hospitals, updates accounts and passwords, checks overall network transfer numbers, and reviews the full permanent activity log. |

### 2.4 Technical Environment
- **Web Browsers**: Any modern desktop, laptop, or tablet browser (Chrome, Edge, Firefox, Safari) with support for mobile and widescreen layouts and printing.
- **Server Software**: Node.js (`v22.x`, version `22.13.0` or higher recommended) running Next.js 15 and React 19.
- **Database**: Built-in SQLite (`node:sqlite` `DatabaseSync`) with automatic safety fallback (`FallbackDatabaseSync`) if a cloud server does not support built-in SQLite.

### 2.5 Important Rules and Limits
1. **No Self-Referrals**: A hospital cannot refer a patient to itself (blocked on the screen, on the server, and in the database).
2. **Protect Past Records When Deleting Departments**: A hospital cannot delete a department if patient referrals have already been sent to it in the past.
3. **Activity History Cannot Be Edited or Deleted**: Database protection blocks anyone—including admins—from modifying or erasing saved audit log rows.
4. **Rejection Always Needs a Reason**: Staff must type at least 5 characters explaining why a patient cannot be admitted before clicking Reject.

### 2.6 Basic Assumptions
- Each hospital has a computer or tablet with internet/network access, a modern browser, and a standard printer for ward sheets.
- Pre-loaded hospitals (`CMH MZD`, `DHQ Athmuqam`, `DHQ Keil`) and demo login cards are test examples for demonstration. In real deployment, these are replaced using environment settings (`.env`) with demo mode turned off.
- Server time is accurate so timestamps in activity logs reflect real event times.

---

## 3. Detailed System Features (Functional Requirements)

### 3.1 Sign-In and Account Access
- **FR-01**: Every user must sign in before viewing dashboards, creating referrals, opening patient details, or managing hospitals.
- **FR-02**: The system shall check Network Admin logins against the `Admin` table and Hospital In-Charge logins against the `Hospital` table using securely scrambled (`scrypt`) passwords.
- **FR-03**: After login, the system shall create a secure browser cookie (`ihpras_session`) valid for 12 hours and verify on every request that the user's account is still active.
- **FR-04**: If an account has been turned off (`is_active = 0`), the system shall block login and immediately block further access.

### 3.2 Managing Hospitals and Departments
- **FR-05**: The system shall store each hospital's unique ID, name, address, optional photo/logo link, In-Charge name and email, and active status.
- **FR-06**: The Network Administrator shall be able to add new hospitals (with at least one department), update hospital details, reset passwords (minimum 8 characters), and turn hospital accounts on or off (except the main admin account).
- **FR-07**: A Hospital In-Charge shall be able to add new unique departments to their own hospital and remove unused ones.
- **FR-08**: The system shall block deleting a department if any referral record already points to it.

### 3.3 Creating and Checking a New Referral
- **FR-09**: Only signed-in Hospital In-Charge users can create new patient referrals.
- **FR-10**: The referral form shall collect four clear groups of information:
  1. **Receiving Hospital & Department**: Target hospital (never the sender's own hospital), active department inside that hospital, and urgency (`EMERGENCY`, `URGENT`, or `ROUTINE`).
  2. **Patient Details**: Full name (2–200 letters), age (`0` to `130`), gender (`Male`, `Female`, or `Other`), phone number (7–30 characters), and optional ID / MRN (up to 60 characters).
  3. **Clinical Presentation**: Main medical problem, reason for transfer, and vital signs (BP, heart rate, oxygen level, breathing rate, temperature).
  4. **Treatment Already Given**: Lab/scan tests done, medicines given, procedures completed, and handover instructions.
- **FR-11**: The exact same field checks (`validateReferralInput`) shall run in the browser and on the server so wrong or missing values are highlighted clearly.
- **FR-12**: When submitted, the system shall create a unique reference ID (`REF-YYYYMMDD-XXXXXX`) and patient ID (`PAT-XXXXXXXX`) in one safe all-or-nothing database save.
- **FR-13**: Every newly created referral starts in the `PENDING` state.

### 3.4 Instant Alerts, Blinking Reminders, and Retries
- **FR-14**: Right after saving a referral, the system shall create an alert (`Notification`) for the receiving hospital and mark `notification_delivered = 1`.
- **FR-15**: If sending the alert fails, the system shall keep the referral safely saved, warn the sending hospital honestly, and show the referral as needing attention.
- **FR-16**: The sending hospital shall be able to click **Retry notification** (`RETRY_NOTIFICATION`) to resend any failed alert.
- **FR-17**: On the receiving hospital's dashboard, the **Incoming** tab appears first, places `PENDING` referrals at the top, and keeps them blinking continuously (with a glowing `NEW · PENDING ACCEPTANCE` badge) until a user responds.

### 3.5 Accepting, Rejecting, and Informing the Sending Hospital
- **FR-18**: Only the designated receiving hospital is allowed to accept or reject a `PENDING` referral.
- **FR-19**: Clicking **Accept Referral** (`ACCEPT_REFERRAL`) shall change the status to `ACCEPTED`, save an optional bed/admission note along with the responder's name and time, mark the alert read, and stop the blinking.
- **FR-20**: Clicking **Reject** (`REJECT_REFERRAL`) shall require typing a reason of at least 5 characters, change the status to `REJECTED`, save the note and time, and stop the blinking.
- **FR-21**: When accepted or rejected, the system shall notify the sending hospital and show a green **Accepted** card or red **Rejected** card (with the reason) inside the sending hospital's **Outgoing** tab.

### 3.6 Printing a Clean Admission Sheet
- **FR-22**: Opening any referral (`/referrals/[id]`) shall display complete hospital details, patient details, clinical condition, and prior treatments on one structured sheet.
- **FR-23**: Clicking **Print Admission Sheet** shall automatically hide top bars, background photos, alerts, and web buttons (`@media print` with zero page margins), printing only the clean black-and-white clinical sheet.

### 3.7 Recording Special Clinical Exceptions
- **FR-24**: A receiving hospital shall be able to record a formal **Escalation Exception** (`RECORD_ESCALATION`) of 20 to 2,000 characters when immediate medical adjustments or capacity limits affect normal ward admission.
- **FR-25**: Only one escalation note can be saved per referral, and once saved it is locked with the recorder's name and timestamp.

### 3.8 Permanent Activity Log and Privacy Rules
- **FR-26**: The system shall permanently log logins, failed logins, sign-outs, blocked access attempts, new referrals, opened referrals, accept/reject decisions, alerts, escalations, and hospital/department updates in `AuditLog`.
- **FR-27**: Hospital In-Charges shall see only activity logs belonging to their own hospital, while the Network Admin can view logs across all hospitals.
- **FR-28**: If another hospital tries to view or change a referral it does not belong to, the system shall block the request (`403` error) and record `UNAUTHORIZED_ACCESS_BLOCKED`.

### 3.9 Hospital Transfer Policy Rules
1. Every referral must choose **one** active receiving hospital and valid department.
2. The receiving hospital must be alerted electronically as soon as the referral is saved.
3. Patients must not be turned away informally; any refusal must use the formal **Reject** action with a written reason, or record a formal **Escalation Exception**.

---

## 4. Screens, Devices, and Connections (External Interfaces)

### 4.1 Website Screens (User Interfaces)
- **Login Portal (`/login`)**: Simple email and password form, Light/Dark theme switch, and Quick Sign-In buttons (when demo mode is turned on).
- **Top Navigation Bar**: Shows the signed-in hospital logo and name, page links (`Dashboard`, `New Referral`, `My Hospital & Logs` / `Network & Audit`), theme toggle, notification bell with unread count, user name, and `Sign out` button.
- **Hospital Visual Background**: Displays the signed-in hospital's photo gently behind a clear glass-style layout on every hospital screen.
- **Hospital Dashboard (`/`)**: Two side-by-side panels:
  - *Left Panel (`Statistics`)*: 4 summary count cards (`Total Referrals`, `Pending Review`, `Accepted Cases`, `High Priority`) and 3 visual charts (Urgency, Department workload, Approval Rate).
  - *Right Panel (`Incoming` & `Outgoing` Tabs)*: Incoming tab first with blinking new referrals; Outgoing tab second with Response Summary and colored decision boxes; plus search and filter boxes.
- **New Referral Form (`/referrals/new`)**: 4 clear sections with helpful field hints, inline red validation messages, and a confirmation receipt showing the new reference number.
- **Referral Detail & Print Page (`/referrals/[id]`)**: Full patient handover sheet with Print button, decision controls (if still pending), response status banner, and clinical escalation box.
- **Hospital & Admin Console (`/admin`)**: Lets Hospital In-Charges add/remove their own departments and check `My Audit Log`, and lets the Network Admin manage all hospitals and inspect `System Audit Log`.

### 4.2 Devices and Printers (Hardware)
- Works on desktop computers, laptops, and tablets (`320px` mobile screens up to large desktop monitors).
- Prints cleanly on any black-and-white or color office printer connected to the computer.

### 4.3 Server Connections (API Routes)
All pages talk to the server using these routes:

| Server Route | Methods | What It Does |
| :--- | :--- | :--- |
| `/api/auth/login` | `POST` | Checks email & password and sets the login cookie (`ihpras_session`). |
| `/api/auth/logout` | `POST` | Records sign-out in the activity log and clears the login cookie. |
| `/api/auth/session` | `GET` | Checks who is currently signed in (and loads demo cards if enabled). |
| `/api/referrals` | `GET`, `POST` | `GET`: loads incoming/outgoing/admin referrals and hospitals; `POST`: validates and saves a new referral. |
| `/api/referrals/[id]` | `GET`, `PATCH` | `GET`: opens one referral if authorized; `PATCH`: accepts, rejects, retries alert, or saves escalation. |
| `/api/notifications` | `GET`, `PATCH` | `GET`: gets up to 50 alerts and unread count; `PATCH`: marks all alerts read. |
| `/api/admin` | `GET`, `POST` | `GET`: loads hospitals & audit logs; `POST`: adds/updates hospitals and adds/deletes departments. |

### 4.4 Automatic Refresh and Login Cookies
- The top navigation bar refreshes alert notifications every **10 seconds**.
- The main dashboard refreshes incoming and outgoing referrals automatically every **15 seconds**.
- Login sessions use a secure browser cookie (`HttpOnly`, `SameSite=Lax`) that stops unauthorized scripts from reading the login token.

---

## 5. Quality and Safety Rules (Non-Functional Requirements)

### 5.1 Password and Login Security
- **NFR-01**: Every password is stored using a unique random salt and `scrypt` scrambling so raw passwords are never saved in the database.
- **NFR-02**: Every server route checks the user's signed login cookie on the server before showing or changing any record.

### 5.2 Hospital Privacy Rules
- **NFR-03**: A hospital can only see referrals where it is either the sender or the receiver. Private transfers between two other hospitals remain completely hidden.

### 5.3 Safe All-or-Nothing Data Saving
- **NFR-04**: Saving a new patient, saving the referral, and recording the audit entry happen inside one all-or-nothing transaction so half-saved data can never exist.

### 5.4 Reliable Alerts Even During Network Problems
- **NFR-05**: Even if the alert service fails for a moment, the saved referral is never lost; the website clearly reports the failed alert and lets the user click **Retry**.

### 5.5 Easy-to-Use Design and Accessibility
- **NFR-06**: Required fields are clearly marked with `*`, errors automatically focus the first field to fix, both Light and Dark themes are built in, and buttons/inputs include clear screen-reader labels.

### 5.6 Easy Updates Without Changing Code
- **NFR-07**: Administrators and Hospital In-Charges can add hospitals, update photos, reset passwords, and add or remove departments straight from the web console.

### 5.7 Works Across Different Servers
- **NFR-08**: The system uses built-in SQLite (`node:sqlite`) by default and switches smoothly to a TypeScript file-based storage engine (`FallbackDatabaseSync`) if deployed on a server without native SQLite support.

---

## 6. System Diagrams and Visual Models

This section includes all standard software documentation diagrams needed to understand how CareTransfer works from every angle.

### 6.1 Context Diagram (Big Picture / DFD Level 0)
Shows the big picture: who interacts with **CareTransfer** and what information goes in and out.

```mermaid
flowchart LR
    RefHosp["Sending Hospital In-Charge"]
    RecHosp["Receiving Hospital In-Charge"]
    Admin["Network & Audit Administrator"]
    Printer["Hospital Printer"]

    Sys(("CareTransfer\nReferral & Admission\nSystem"))

    RefHosp -->|"Login info, patient referral form,\nretry alert request"| Sys
    Sys -->|"New reference number, outgoing status,\nAccepted / Rejected messages"| RefHosp

    RecHosp -->|"Login info, Accept / Reject choice,\nexception notes, department updates"| Sys
    Sys -->|"Blinking incoming list, alerts,\npatient summary, hospital logs"| RecHosp

    Admin -->|"Login info, add / edit hospitals,\ndepartment setup"| Sys
    Sys -->|"Network statistics, hospital list,\nfull permanent activity log"| Admin

    Sys -->|"Clean printed admission sheet (@media print)"| Printer
```

---

### 6.2 Data Flow Diagram (Step-by-Step Flow / DFD Level 1)
Breaks CareTransfer into 6 main processes (`1.0` to `6.0`) and shows which database tables (`D1`–`D6`) they read from and write to.

```mermaid
flowchart TD
    RefUser["Sending Hospital In-Charge"]
    RecUser["Receiving Hospital In-Charge"]
    AdminUser["Network & Audit Admin"]

    P1["1.0 Sign In &\nCheck Access"]
    P2["2.0 Check Form &\nSave New Referral"]
    P3["3.0 Send & Refresh\nAlerts"]
    P4["4.0 Accept, Reject,\nor Note Exception"]
    P5["5.0 Build Charts &\nPrint Sheet"]
    P6["6.0 Manage Hospitals,\nDepartments & Logs"]

    D1[("D1: Admin")]
    D2[("D2: Hospital & Department")]
    D3[("D3: Patient")]
    D4[("D4: Referral")]
    D5[("D5: Notification")]
    D6[("D6: AuditLog")]

    RefUser -->|"Email & password"| P1
    RecUser -->|"Email & password"| P1
    AdminUser -->|"Email & password"| P1
    P1 <-->|"Check login"| D1
    P1 <-->|"Check login & role"| D2
    P1 -->|"Save login event"| D6

    RefUser -->|"Patient & treatment details"| P2
    P2 -->|"Check active hospital & dept"| D2
    P2 -->|"Save patient info"| D3
    P2 -->|"Save PENDING referral"| D4
    P2 -->|"Save REFERRAL_CREATED"| D6
    P2 -->|"Tell alert system"| P3

    P3 -->|"Save new alert"| D5
    P3 -->|"Mark alert delivered"| D4
    P3 -->|"Show blinking alerts"| RecUser

    RecUser -->|"Accept / Reject / Exception"| P4
    P4 <-->|"Update status & reply note"| D4
    P4 -->|"Send reply alert to sender"| D5
    P4 -->|"Save decision event"| D6

    D3 -->|"Patient info"| P5
    D4 -->|"Referral & vitals"| P5
    P5 -->|"Charts & Outgoing status"| RefUser
    P5 -->|"Admission sheet & charts"| RecUser

    AdminUser -->|"Add/edit hospitals & depts"| P6
    RecUser -->|"Add/remove own depts"| P6
    P6 <-->|"Save hospital & dept data"| D2
    P6 -->|"Save admin change"| D6
    D6 -->|"Read activity history"| P6
    P6 -->|"Show activity log"| AdminUser
```

---

### 6.3 Use Case Diagram (Who Can Do What)
Shows each type of user and every task they can perform inside CareTransfer.

```mermaid
flowchart LR
    Hosp["Hospital In-Charge\n(Sending or Receiving)"]
    Admin["Network & Audit\nAdministrator"]

    subgraph Boundary["CareTransfer System"]
        UC1(["Sign In / Sign Out & Switch Theme"])
        UC2(["View Hospital Dashboard & Charts"])
        UC3(["Submit New Patient Referral"])
        UC4(["See Blinking Alerts & Notifications"])
        UC5(["Retry a Failed Alert"])
        UC6(["Read Patient & Treatment Summary"])
        UC7(["Accept or Reject Referral with Reason"])
        UC8(["Print Clean Admission Sheet"])
        UC9(["Record Special Clinical Exception"])
        UC10(["Add or Remove Own Departments"])
        UC11(["View Own Hospital Activity Log"])
        UC12(["Add & Edit Hospital Accounts"])
        UC13(["View Network Overview & Full Log"])
    end

    Hosp --- UC1
    Hosp --- UC2
    Hosp --- UC3
    Hosp --- UC4
    Hosp --- UC5
    Hosp --- UC6
    Hosp --- UC7
    Hosp --- UC8
    Hosp --- UC9
    Hosp --- UC10
    Hosp --- UC11

    Admin --- UC1
    Admin --- UC12
    Admin --- UC13
    Admin --- UC6
    Admin --- UC8
```

| Use Case ID | Task Name | Who Uses It | When It Runs | Result |
| :--- | :--- | :--- | :--- | :--- |
| `UC-01` | Sign In / Sign Out | Hospital In-Charge, Network Admin | User has an active account | User enters or leaves the system safely; event logged. |
| `UC-02` | View Dashboard & Charts | Hospital In-Charge | User is signed in | Shows live counts and charts on left, Incoming & Outgoing tabs on right. |
| `UC-03` | Submit New Referral | Sending Hospital In-Charge | Form valid and destination active | Saves Patient and `PENDING` Referral, logs action, and alerts destination. |
| `UC-04` | See Blinking Alert | Receiving Hospital In-Charge | A new `PENDING` referral arrives | Referral flashes continuously at top of Incoming list until reviewed. |
| `UC-05` | Retry Failed Alert | Sending Hospital In-Charge | Alert failed to send earlier | Tries delivering the alert again and logs result. |
| `UC-06`–`UC-07` | Review & Decide | Receiving Hospital In-Charge | Referral is still `PENDING` | Saves `ACCEPTED` or `REJECTED` (with reason), stops blinking, updates sender. |
| `UC-08` | Print Admission Sheet | Receiving / Sending Staff | User belongs to that referral | Prints a clean white bedside summary without web menus or buttons. |
| `UC-09` | Record Exception | Receiving Hospital In-Charge | No exception note saved yet | Saves medical explanation (20–2,000 chars) and logs it. |
| `UC-10`–`UC-11` | Manage Depts & Logs | Hospital In-Charge | Signed in as hospital | Adds/removes unused own departments and views own activity log. |
| `UC-12`–`UC-13` | Network Administration | Network & Audit Admin | Signed in as Network Admin | Manages all hospitals, accounts, departments, and full system log. |

---

### 6.4 System Architecture Diagram (How the App Is Built)
Shows the three simple layers of the application: the screens seen in the browser, the server logic behind them, and the SQLite database underneath.

```mermaid
flowchart TD
    subgraph Presentation["Layer 1: Web Pages Seen by Users (Browser / React 19)"]
        LoginUI["Login Page (/login)"]
        NavUI["Top Navigation Bar, Theme Switch & Alert Bell"]
        DashUI["Side-by-Side Dashboard (/)\nLeft: Statistics | Right: Incoming & Outgoing"]
        NewRefUI["New Referral Form (/referrals/new)"]
        DetailUI["Referral Detail & Print View (/referrals/:id)"]
        AdminUI["Hospital & Network Settings (/admin)"]
    end

    subgraph Application["Layer 2: Server Rules & APIs (Next.js Route Handlers)"]
        AuthMod["Login & Session Check (auth.ts)"]
        ValMod["Shared Form Field Checker (validation.ts)"]
        RefMod["Hospital Referral Queries (referrals.ts)"]
        NotifMod["Alert Sender & Retry Helper (notification.ts)"]
        AuditMod["Permanent Activity Logger (audit.ts)"]
    end

    subgraph Persistence["Layer 3: Database Storage (SQLite)"]
        PrimaryDB["Built-In SQLite Database\nSaves 7 Connected Tables + Protection Triggers"]
        FallbackDB["Backup File Database (sqlite-fallback.ts)\nRuns Automatically if SQLite Is Unavailable"]
    end

    LoginUI --> AuthMod
    NavUI --> AuthMod
    NavUI --> NotifMod
    DashUI --> RefMod
    NewRefUI --> ValMod
    NewRefUI --> RefMod
    DetailUI --> RefMod
    DetailUI --> NotifMod
    AdminUI --> AuditMod

    AuthMod --> PrimaryDB
    RefMod --> PrimaryDB
    NotifMod --> PrimaryDB
    AuditMod --> PrimaryDB
    PrimaryDB -.->|"Automatic backup mode"| FallbackDB
```

---

### 6.5 Website Screen Flow Diagram
Shows how users move from one website screen to another.

```mermaid
flowchart LR
    Unauth["Visitor (Not Signed In)"] --> Login["/login\nEmail Form & Quick Sign-In Cards"]
    Login -->|"Signed in as\nHospital In-Charge"| Dash["/ Hospital Dashboard\nLeft: Statistics\nRight: Incoming & Outgoing"]
    Login -->|"Signed in as\nNetwork Admin"| AdminDash["/ Network Overview\nAll Hospitals Stats & Table"]

    Dash -->|"Click New Patient Referral"| NewRef["/referrals/new\n4-Part Transfer Form"]
    NewRef -->|"Form Saved"| Receipt["Confirmation Box\nReference ID & Open Link"]
    Receipt --> Detail["/referrals/:id\nSummary, Accept/Reject & Print"]
    Dash -->|"Click Open on Referral"| Detail
    AdminDash -->|"Click Open on Any Row"| Detail

    Detail -->|"Click Print Admission Sheet"| PrintOut["Printer Output\nClean White Clinical Sheet"]

    Dash -->|"Click My Hospital & Logs"| HospAdmin["/admin\nOwn Departments & Activity Log"]
    AdminDash -->|"Click Network & Audit"| NetAdmin["/admin\nAll Hospitals, Accounts & Full Log"]

    HospAdmin -->|"Click Sign out"| Login
    NetAdmin -->|"Click Sign out"| Login
```

---

### 6.6 Database Design — Entity-Relationship Diagram (ERD)
Shows all **7 connected database tables**, their columns, Primary Keys (`PK`), Foreign Keys (`FK`), Unique Keys (`UK`), and how they connect to one another.

```mermaid
erDiagram
    Admin {
        TEXT admin_id PK
        TEXT admin_name
        TEXT admin_email UK
        TEXT password_hash
        INTEGER is_active
        TEXT created_at
    }

    Hospital {
        TEXT hospital_id PK
        TEXT hospital_name
        TEXT hospital_location
        TEXT hospital_image
        TEXT incharge
        TEXT incharge_email UK
        TEXT password_hash
        TEXT role
        INTEGER is_active
    }

    Department {
        TEXT dept_id PK
        TEXT dept_name
        TEXT hospital_id FK
    }

    Patient {
        TEXT patient_id PK
        TEXT patient_name
        INTEGER age
        TEXT gender
        TEXT contact_number
        TEXT national_id_or_mrn
    }

    Referral {
        TEXT referral_id PK
        TEXT patient_id FK
        TEXT referring_hospital_id FK
        TEXT receiving_hospital_id FK
        TEXT destination_department_id FK
        TEXT referral_date
        TEXT urgency
        TEXT presenting_condition
        TEXT referral_reason
        TEXT clinical_details
        TEXT investigations_done
        TEXT medications_given
        TEXT procedures_performed
        TEXT clinical_notes
        TEXT submitted_by_incharge
        INTEGER notification_delivered
        TEXT status
        TEXT response_note
        TEXT responded_by
        TEXT responded_at
        TEXT escalation_exception_reason
        TEXT escalation_recorded_by
        TEXT escalation_recorded_at
    }

    Notification {
        TEXT notification_id PK
        TEXT referral_id FK
        TEXT receiving_hospital_id FK
        TEXT message
        INTEGER is_read
        TEXT delivery_status
        TEXT created_at
    }

    AuditLog {
        TEXT audit_id PK
        TEXT action
        TEXT actor_hospital_id
        TEXT actor_incharge
        TEXT target_id
        TEXT details
        TEXT created_at
    }

    Hospital ||--|{ Department : "has"
    Patient ||--o{ Referral : "referred_in"
    Hospital ||--o{ Referral : "sends"
    Hospital ||--o{ Referral : "receives"
    Department ||--o{ Referral : "destination_for"
    Referral ||--o{ Notification : "creates"
    Hospital ||--o{ Notification : "receives_alert"
    Hospital ||--o{ AuditLog : "records"
    Admin ||--o{ AuditLog : "reviews"
```

#### Simple Summary of Database Safety Rules
- **No self-transfers**: Sending hospital and receiving hospital must be two different facilities.
- **Valid patient age**: Age must be a whole number from `0` to `130`.
- **Allowed status and urgency labels**: Status can only be `PENDING`, `ACCEPTED`, or `REJECTED`; urgency can only be `ROUTINE`, `URGENT`, or `EMERGENCY`.
- **Locked activity history**: `AuditLog` triggers (`trg_audit_no_update`, `trg_audit_no_delete`) block editing or deleting saved log records.

---

### 6.7 Software Structure — UML Class Diagram
Shows the main data objects in the software, what information each holds, and what actions each can perform.

```mermaid
classDiagram
    class Admin {
        +string admin_id
        +string admin_name
        +string admin_email
        +string password_hash
        +number is_active
        +string created_at
        +createHospitalAccount() string
        +updateHospitalAccount() void
        +viewSystemAuditLogs() list
    }

    class Hospital {
        +string hospital_id
        +string hospital_name
        +string hospital_location
        +string hospital_image
        +string incharge
        +string incharge_email
        +string password_hash
        +Role role
        +number is_active
        +createReferral(input) string
        +acceptReferral(referralId, note) void
        +rejectReferral(referralId, reason) void
        +addDepartment(deptName) string
        +removeDepartment(deptId) void
    }

    class Department {
        +string dept_id
        +string dept_name
        +string hospital_id
    }

    class Patient {
        +string patient_id
        +string patient_name
        +number age
        +string gender
        +string contact_number
        +string national_id_or_mrn
    }

    class Referral {
        +string referral_id
        +string patient_id
        +string referring_hospital_id
        +string receiving_hospital_id
        +string destination_department_id
        +string referral_date
        +Urgency urgency
        +string presenting_condition
        +string referral_reason
        +string clinical_details
        +string investigations_done
        +string medications_given
        +string procedures_performed
        +string clinical_notes
        +string submitted_by_incharge
        +number notification_delivered
        +ReferralStatus status
        +string response_note
        +string responded_by
        +string responded_at
        +string escalation_exception_reason
        +string escalation_recorded_by
        +string escalation_recorded_at
        +validateInput() list
        +recordEscalation(reason) void
        +printAdmissionSheet() void
    }

    class Notification {
        +string notification_id
        +string referral_id
        +string receiving_hospital_id
        +string message
        +number is_read
        +string delivery_status
        +string created_at
        +dispatch() DispatchResult
        +retry() DispatchResult
        +markAllRead() void
    }

    class AuditLog {
        +string audit_id
        +string action
        +string actor_hospital_id
        +string actor_incharge
        +string target_id
        +string details
        +string created_at
        +recordAudit(params) void
        +getAuditLogs(limit, filter) list
    }

    Admin "1" --> "0..*" Hospital : manages
    Admin "1" --> "0..*" AuditLog : reviews
    Hospital "1" *-- "1..*" Department : owns
    Hospital "1" --> "0..*" Referral : sends
    Hospital "1" --> "0..*" Referral : receives
    Department "1" --> "0..*" Referral : assigned_to
    Patient "1" --> "1..*" Referral : patient_in
    Referral "1" --> "1..*" Notification : sends_alert
    Hospital "1" --> "0..*" Notification : notified_via
    Hospital "1" --> "0..*" AuditLog : logs
```

---

### 6.8 Step-by-Step Interaction — UML Sequence Diagrams
These two diagrams show the exact order of messages between the user, the web screen, the server, and the database.

#### 6.8.1 Signing In Safely

```mermaid
sequenceDiagram
    autonumber
    actor User as Hospital In-Charge or Admin
    participant LoginUI as Login Page
    participant AuthAPI as Login Server Route
    participant DB as SQLite Database
    participant Audit as AuditLog Table

    User->>LoginUI: Type email & password and click Sign In
    LoginUI->>AuthAPI: Send email and password to server
    AuthAPI->>DB: Look up account in Admin or Hospital table
    DB-->>AuthAPI: Return saved account with scrambled password
    AuthAPI->>AuthAPI: Check if password matches

    alt Correct Password & Account Is Active
        AuthAPI->>Audit: Record USER_SIGN_IN in activity log
        AuthAPI->>AuthAPI: Create 12-hour signed login cookie
        AuthAPI-->>LoginUI: Login accepted with secure browser cookie
        LoginUI-->>User: Open Dashboard screen
    else Wrong Email or Password
        AuthAPI->>Audit: Record USER_SIGN_IN_FAILED in activity log
        AuthAPI-->>LoginUI: Error 401: Invalid email or password
        LoginUI-->>User: Show error message box
    else Account Turned Off
        AuthAPI-->>LoginUI: Error 403: Account deactivated
    end
```

#### 6.8.2 Sending a Referral, Blinking Alert, Accept/Reject, and Printing

```mermaid
sequenceDiagram
    autonumber
    actor RefHosp as Sending Hospital In-Charge
    participant NewForm as New Referral Form
    participant RefAPI as Referrals Server API
    participant DB as SQLite Database
    participant NotifSvc as Alert Service
    participant RecDash as Receiving Dashboard & Sheet
    actor RecHosp as Receiving Hospital In-Charge

    RefHosp->>NewForm: Fill 4 clinical sections & click Submit Referral
    NewForm->>NewForm: Check fields in browser first
    NewForm->>RefAPI: Send referral form to server
    RefAPI->>RefAPI: Re-check all fields & verify destination department
    RefAPI->>DB: Save Patient, PENDING Referral & AuditLog together
    DB-->>RefAPI: Save complete (new ID REF-YYYYMMDD-XXXXXX)
    RefAPI->>NotifSvc: Send incoming alert
    NotifSvc->>DB: Save DELIVERED Notification & set notification_delivered = 1
    RefAPI-->>NewForm: Success confirmation with reference number
    NewForm-->>RefHosp: Show reference number receipt card

    RecDash->>RefAPI: Auto-refresh referrals (every 15s) and alerts (every 10s)
    RefAPI-->>RecDash: Return pending referral at top of Incoming tab
    RecDash-->>RecHosp: Row blinks continuously with pulsing NEW badge

    RecHosp->>RecDash: Review patient summary & make decision
    alt Receiving Hospital Accepts
        RecHosp->>RefAPI: Click Accept Referral (optional admission note)
        RefAPI->>DB: Set status = ACCEPTED, save responder, mark alert read
        RefAPI->>DB: Save reply notification for sending hospital + AuditLog
        RefAPI-->>RecDash: Stop blinking & show Green Accepted banner
        RefHosp->>RefAPI: Sending Outgoing tab shows Green Accepted notice
        RecHosp->>RecDash: Click Print Admission Sheet for bedside clipboard
    else Receiving Hospital Rejects
        RecHosp->>RefAPI: Click Reject & enter clinical reason (>= 5 chars)
        RefAPI->>DB: Set status = REJECTED, save reason, mark alert read
        RefAPI->>DB: Save reply notification + AuditLog
        RefAPI-->>RecDash: Stop blinking & show Red Rejected banner
        RefHosp->>RefAPI: Sending Outgoing tab shows Red notice with reason
    end
```

---

### 6.9 Transfer Decision Flow — UML Activity Diagram
Follows the complete journey of a patient referral from form entry to final handover or retry.

```mermaid
flowchart TD
    Start(["Start: Sending In-Charge Signs In"]) --> FillForm["Open New Referral & Fill 4 Sections\n(Hospital/Dept, Patient, Vitals, Treatment)"]
    FillForm --> ValidCheck{"All Fields Valid &\nDifferent Hospital?"}
    ValidCheck -->|"No"| ShowErr["Highlight Missing / Wrong Fields\n& Move Cursor to First Error"]
    ShowErr --> FillForm

    ValidCheck -->|"Yes"| AtomicSave["Save Patient, PENDING Referral\n& Audit Record Together"]
    AtomicSave --> DispatchNotif["Send Alert to Receiving Hospital"]
    DispatchNotif --> NotifOK{"Did Alert\nGo Through?"}

    NotifOK -->|"No (Error)"| FlagRetry["Show Warning Banner &\nEnable Retry Notification Button"]
    FlagRetry --> RetryClick["Sending Hospital Clicks Retry"]
    RetryClick --> DispatchNotif

    NotifOK -->|"Yes"| BlinkQueue["Referral Appears at Top of Incoming Tab\nand Blinks Continuously"]
    BlinkQueue --> RecOpen["Receiving In-Charge Opens Referral Summary"]
    RecOpen --> Decision{"Can Receiving Hospital\nAdmit Patient?"}

    Decision -->|"Accept"| AcceptFlow["Click Accept Referral:\nStatus = ACCEPTED, Blinking Stops"]
    Decision -->|"Reject"| RejectReason["Type Reason (>= 5 chars)\n& Click Confirm Reject"]
    RejectReason --> RejectFlow["Status = REJECTED, Blinking Stops"]

    AcceptFlow --> InformRef["Update Sending Outgoing Tab (Green Notice)"]
    RejectFlow --> InformRefRed["Update Sending Outgoing Tab (Red Notice + Reason)"]

    InformRef --> EscCheck{"Special Medical\nException Needed?"}
    EscCheck -->|"Yes"| RecordEsc["Save Exception Justification\n(20-2000 chars) + AuditLog"]
    EscCheck -->|"No"| PrintSheet["Print Clean Admission Sheet (@media print)"]
    RecordEsc --> PrintSheet

    PrintSheet --> Done(["End: Handover Complete"])
    InformRefRed --> Done
```

---

### 6.10 Referral Status Lifecycle — State Transition Diagram
Shows every stage a referral moves through—from typing the form, waiting with a blinking alert, to being accepted, printed, or rejected.

```mermaid
stateDiagram-v2
    [*] --> DraftEntry : Staff fills referral form

    DraftEntry --> DraftEntry : Validation fails
    DraftEntry --> PENDING : Saved safely in database

    state "PENDING - Blinks Continuously in Incoming Tab" as PENDING {
        [*] --> SendingAlert
        SendingAlert --> AlertFailed : Alert error
        AlertFailed --> AlertActive : Sending hospital clicks Retry
        SendingAlert --> AlertActive : Alert delivered
        AlertActive --> AlertRead : Receiving hospital opens summary
    }

    state "ACCEPTED - Approved for Admission" as ACCEPTED {
        [*] --> ReadyForWard
        ReadyForWard --> Printed : Print Admission Sheet
        ReadyForWard --> ExceptionNoted : Record Clinical Exception
        ExceptionNoted --> Printed : Print Admission Sheet
    }

    state "REJECTED - Cannot Admit Patient" as REJECTED

    PENDING --> ACCEPTED : Receiving hospital clicks Accept
    PENDING --> REJECTED : Receiving hospital clicks Reject with reason

    ACCEPTED --> [*] : Sending Outgoing tab shows Green Accepted notice
    REJECTED --> [*] : Sending Outgoing tab shows Red notice with reason
```

import type { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import crypto from "node:crypto";
import { FallbackDatabaseSync } from "./sqlite-fallback";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Role = "HOSPITAL_INCHARGE" | "NETWORK_ADMIN";
export type Urgency = "ROUTINE" | "URGENT" | "EMERGENCY";

export interface HospitalRecord {
  hospital_id: string;
  hospital_name: string;
  hospital_location: string;
  incharge: string;
  incharge_email: string;
  password_hash: string;
  role: Role;
  is_active: number;
}

export interface AdminRecord {
  admin_id: string;
  admin_name: string;
  admin_email: string;
  password_hash: string;
  is_active: number;
  created_at: string;
}

export type PublicHospital = Omit<HospitalRecord, "password_hash">;

export interface DepartmentRecord {
  dept_id: string;
  dept_name: string;
  hospital_id: string;
}

export interface ReferralRecord {
  referral_id: string;
  patient_id: string;
  referring_hospital_id: string;
  receiving_hospital_id: string;
  destination_department_id: string;
  referral_date: string;
  urgency: Urgency;
  presenting_condition: string;
  referral_reason: string;
  clinical_details: string;
  investigations_done: string;
  medications_given: string;
  procedures_performed: string;
  clinical_notes: string;
  submitted_by_incharge: string;
  notification_delivered: number;
  escalation_exception_reason: string | null;
  escalation_recorded_by: string | null;
  escalation_recorded_at: string | null;
}

export interface ReferralFullView extends ReferralRecord {
  patient_name: string;
  patient_age: number;
  patient_gender: string;
  patient_contact: string;
  patient_mrn: string | null;
  referring_hospital_name: string;
  referring_hospital_location: string;
  referring_incharge: string;
  receiving_hospital_name: string;
  receiving_hospital_location: string;
  receiving_incharge: string;
  destination_department_name: string;
}

export interface NotificationRecord {
  notification_id: string;
  referral_id: string;
  receiving_hospital_id: string;
  message: string;
  is_read: number;
  delivery_status: "DELIVERED" | "FAILED";
  created_at: string;
}

export interface AuditLogRecord {
  audit_id: string;
  action: string;
  actor_hospital_id: string;
  actor_incharge: string;
  target_id: string;
  details: string;
  created_at: string;
  actor_hospital_name?: string;
}

/* ------------------------------------------------------------------ */
/* Password hashing (scrypt, per-user random salt)                     */
/* ------------------------------------------------------------------ */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, saltHex, hashHex] = stored.split("$");
  if (alg !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/* ------------------------------------------------------------------ */
/* ID generation (collision-checked)                                   */
/* ------------------------------------------------------------------ */

const ID_TABLES = {
  Hospital: "hospital_id",
  Department: "dept_id",
  Patient: "patient_id",
  Referral: "referral_id",
  Notification: "notification_id",
  AuditLog: "audit_id",
} as const;

type IdTable = keyof typeof ID_TABLES;

function randomHex(bytes: number): string {
  return crypto.randomBytes(bytes).toString("hex").toUpperCase();
}

export function generateUniqueId(db: DatabaseSync, table: IdTable, prefix: string, bytes = 4): string {
  const column = ID_TABLES[table];
  const exists = db.prepare(`SELECT 1 AS found FROM ${table} WHERE ${column} = ?`);
  for (let attempt = 0; attempt < 10; attempt++) {
    const id = `${prefix}-${randomHex(bytes)}`;
    if (!exists.get(id)) return id;
  }
  throw new Error(`Unable to generate a unique ${table} identifier.`);
}

export function generateReferralId(db: DatabaseSync, date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10).replace(/-/g, "");
  return generateUniqueId(db, "Referral", `REF-${stamp}`, 3);
}

/* ------------------------------------------------------------------ */
/* Transactions                                                        */
/* ------------------------------------------------------------------ */

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Runtime configuration                                               */
/* ------------------------------------------------------------------ */

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE !== "false";
}

/* ------------------------------------------------------------------ */
/* Connection                                                          */
/* ------------------------------------------------------------------ */

const globalForDb = globalThis as unknown as {
  ihprasDb?: DatabaseSync;
  ihprasDbInitialized?: boolean;
};

export function getDbPath(): string {
  if (process.env.DATABASE_DIR) {
    if (!fs.existsSync(process.env.DATABASE_DIR)) fs.mkdirSync(process.env.DATABASE_DIR, { recursive: true });
    return path.join(process.env.DATABASE_DIR, "hospital_referral.db");
  }
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "hospital_referral.db");
  }
  const localDir = path.join(process.cwd(), "data");
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    fs.accessSync(localDir, fs.constants.W_OK);
    return path.join(localDir, "hospital_referral.db");
  } catch {
    return path.join(os.tmpdir(), "hospital_referral.db");
  }
}

function createDbInstance(): DatabaseSync {
  try {
    const req = createRequire(import.meta.url);
    const sqliteModule = req("node" + ":sqlite") as { DatabaseSync: typeof DatabaseSync };
    const db = new sqliteModule.DatabaseSync(getDbPath());
    try {
      db.exec("PRAGMA journal_mode = WAL;");
    } catch {
      db.exec("PRAGMA journal_mode = DELETE;");
    }
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA busy_timeout = 5000;");
    return db;
  } catch {
    return new FallbackDatabaseSync() as unknown as DatabaseSync;
  }
}

export function getDb(): DatabaseSync {
  if (!globalForDb.ihprasDb) {
    globalForDb.ihprasDb = createDbInstance();
  }
  if (!globalForDb.ihprasDbInitialized) {
    initializeSchema(globalForDb.ihprasDb);
    const { cnt } = globalForDb.ihprasDb
      .prepare("SELECT COUNT(*) AS cnt FROM Hospital")
      .get() as unknown as { cnt: number };
    if (cnt === 0) {
      seedDatabase(globalForDb.ihprasDb);
    } else {
      const adminCfg = getAdminConfig();
      const existingAdmin = globalForDb.ihprasDb
        .prepare("SELECT * FROM Admin WHERE admin_id = 'ADM-001'")
        .get() as unknown as AdminRecord | undefined;
      if (!existingAdmin) {
        globalForDb.ihprasDb
          .prepare(
            "INSERT INTO Admin (admin_id, admin_name, admin_email, password_hash, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)"
          )
          .run("ADM-001", adminCfg.incharge, adminCfg.incharge_email, hashPassword(adminCfg.password), new Date().toISOString());
      } else if (
        existingAdmin.admin_email.toLowerCase() !== adminCfg.incharge_email.toLowerCase() ||
        !verifyPassword(adminCfg.password, existingAdmin.password_hash)
      ) {
        globalForDb.ihprasDb
          .prepare("UPDATE Admin SET admin_name = ?, admin_email = ?, password_hash = ? WHERE admin_id = 'ADM-001'")
          .run(adminCfg.incharge, adminCfg.incharge_email, hashPassword(adminCfg.password));
      }

      if (isDemoMode()) {
        const demoPass = getDemoHospitalPassword();
        const demoHospitals = globalForDb.ihprasDb
          .prepare("SELECT hospital_id, password_hash FROM Hospital WHERE hospital_id IN ('HOSP-001', 'HOSP-002', 'HOSP-003', 'HOSP-004')")
          .all() as unknown as Array<{ hospital_id: string; password_hash: string }>;
        for (const h of demoHospitals) {
          if (!verifyPassword(demoPass, h.password_hash)) {
            globalForDb.ihprasDb
              .prepare("UPDATE Hospital SET password_hash = ? WHERE hospital_id = ?")
              .run(hashPassword(demoPass), h.hospital_id);
          }
        }
      }
    }
    globalForDb.ihprasDbInitialized = true;
  }
  return globalForDb.ihprasDb;
}

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS Admin (
      admin_id TEXT NOT NULL PRIMARY KEY,
      admin_name TEXT NOT NULL,
      admin_email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Hospital (
      hospital_id TEXT NOT NULL PRIMARY KEY,
      hospital_name TEXT NOT NULL,
      hospital_location TEXT NOT NULL,
      incharge TEXT NOT NULL CHECK (length(incharge) <= 250),
      incharge_email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'HOSPITAL_INCHARGE' CHECK (role IN ('HOSPITAL_INCHARGE', 'NETWORK_ADMIN')),
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS Department (
      dept_id TEXT NOT NULL PRIMARY KEY,
      dept_name TEXT NOT NULL,
      hospital_id TEXT NOT NULL REFERENCES Hospital(hospital_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS Patient (
      patient_id TEXT NOT NULL PRIMARY KEY,
      patient_name TEXT NOT NULL,
      age INTEGER NOT NULL CHECK (age BETWEEN 0 AND 130),
      gender TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      national_id_or_mrn TEXT
    );

    CREATE TABLE IF NOT EXISTS Referral (
      referral_id TEXT NOT NULL PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES Patient(patient_id),
      referring_hospital_id TEXT NOT NULL REFERENCES Hospital(hospital_id),
      receiving_hospital_id TEXT NOT NULL REFERENCES Hospital(hospital_id),
      destination_department_id TEXT NOT NULL REFERENCES Department(dept_id),
      referral_date TEXT NOT NULL,
      urgency TEXT NOT NULL CHECK (urgency IN ('ROUTINE', 'URGENT', 'EMERGENCY')),
      presenting_condition TEXT NOT NULL,
      referral_reason TEXT NOT NULL,
      clinical_details TEXT NOT NULL,
      investigations_done TEXT NOT NULL,
      medications_given TEXT NOT NULL,
      procedures_performed TEXT NOT NULL,
      clinical_notes TEXT NOT NULL,
      submitted_by_incharge TEXT NOT NULL,
      notification_delivered INTEGER NOT NULL DEFAULT 0,
      escalation_exception_reason TEXT,
      escalation_recorded_by TEXT,
      escalation_recorded_at TEXT,
      CHECK (referring_hospital_id <> receiving_hospital_id)
    );

    CREATE INDEX IF NOT EXISTS idx_referral_receiving ON Referral(receiving_hospital_id, referral_date);
    CREATE INDEX IF NOT EXISTS idx_referral_referring ON Referral(referring_hospital_id, referral_date);

    CREATE TABLE IF NOT EXISTS Notification (
      notification_id TEXT NOT NULL PRIMARY KEY,
      referral_id TEXT NOT NULL REFERENCES Referral(referral_id) ON DELETE CASCADE,
      receiving_hospital_id TEXT NOT NULL REFERENCES Hospital(hospital_id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      delivery_status TEXT NOT NULL CHECK (delivery_status IN ('DELIVERED', 'FAILED')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS AuditLog (
      audit_id TEXT NOT NULL PRIMARY KEY,
      action TEXT NOT NULL,
      actor_hospital_id TEXT NOT NULL,
      actor_incharge TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_created ON AuditLog(created_at);

    CREATE TRIGGER IF NOT EXISTS trg_audit_no_update BEFORE UPDATE ON AuditLog
    BEGIN SELECT RAISE(ABORT, 'Audit records are immutable'); END;
    CREATE TRIGGER IF NOT EXISTS trg_audit_no_delete BEFORE DELETE ON AuditLog
    BEGIN SELECT RAISE(ABORT, 'Audit records are immutable'); END;
  `);
}

/* ------------------------------------------------------------------ */
/* Environment-backed Admin & Demo credentials                         */
/* ------------------------------------------------------------------ */

export function getAdminConfig() {
  return {
    hospital_id: "ADMIN",
    hospital_name: "Network & Audit Administration",
    hospital_location: "Central Network Governance",
    incharge: process.env.ADMIN_NAME || "Network & Audit Administrator",
    incharge_email: (process.env.ADMIN_EMAIL || "admin@referralnet.org").trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "Admin@123",
    role: "NETWORK_ADMIN" as const,
  };
}

export function getDemoHospitalPassword(): string {
  return process.env.DEMO_HOSPITAL_PASSWORD || "Incharge@123";
}

export function seedDatabase(db: DatabaseSync): void {
  const hospPassword = getDemoHospitalPassword();
  const adminCfg = getAdminConfig();
  withTransaction(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_audit_no_update; DROP TRIGGER IF EXISTS trg_audit_no_delete;");
    db.exec(
      "DELETE FROM AuditLog; DELETE FROM Notification; DELETE FROM Referral; DELETE FROM Patient; DELETE FROM Department; DELETE FROM Hospital; DELETE FROM Admin;"
    );

    db.prepare(`
      INSERT INTO Admin (admin_id, admin_name, admin_email, password_hash, is_active, created_at)
      VALUES (?, ?, ?, ?, 1, ?)
    `).run("ADM-001", adminCfg.incharge, adminCfg.incharge_email, hashPassword(adminCfg.password), new Date().toISOString());

    const insertHospital = db.prepare(`
      INSERT INTO Hospital (hospital_id, hospital_name, hospital_location, incharge, incharge_email, password_hash, role, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 'HOSPITAL_INCHARGE', 1)
    `);

    const hospitals: Array<[string, string, string, string, string]> = [
      ["HOSP-001", "City General Hospital", "Main Boulevard, Civic Center District", "Dr. Sarah Ahmed", process.env.DEMO_HOSP_1_EMAIL || "incharge@citygeneral.org"],
      ["HOSP-002", "Metro Cardiac & Neuro Institute", "Medical City Avenue, Block B", "Dr. Kamran Siddiqui", process.env.DEMO_HOSP_2_EMAIL || "incharge@metroheart.org"],
      ["HOSP-003", "Regional Children & Women Hospital", "University Road, North Wing", "Dr. Ayesha Tariq", process.env.DEMO_HOSP_3_EMAIL || "incharge@stlukes.org"],
      ["HOSP-004", "Central Tertiary Care Center", "Phase 4 Healthcare Corridor", "Dr. Bilal Mansoor", process.env.DEMO_HOSP_4_EMAIL || "incharge@regionaltrauma.org"],
    ];
    for (const [id, name, loc, incharge, email] of hospitals) {
      insertHospital.run(id, name, loc, incharge, email.trim().toLowerCase(), hashPassword(hospPassword));
    }

    const insertDept = db.prepare("INSERT INTO Department (dept_id, dept_name, hospital_id) VALUES (?, ?, ?)");
    const departments: Array<[string, string, string]> = [
      ["DEPT-101", "Emergency & Trauma", "HOSP-001"],
      ["DEPT-102", "Internal Medicine", "HOSP-001"],
      ["DEPT-103", "General Surgery", "HOSP-001"],
      ["DEPT-104", "Cardiology", "HOSP-001"],
      ["DEPT-201", "Cardiology & CCU", "HOSP-002"],
      ["DEPT-202", "Interventional Cath Lab", "HOSP-002"],
      ["DEPT-203", "Neurology & Stroke Unit", "HOSP-002"],
      ["DEPT-204", "Neuro-ICU", "HOSP-002"],
      ["DEPT-301", "Pediatrics", "HOSP-003"],
      ["DEPT-302", "Neonatal ICU (NICU)", "HOSP-003"],
      ["DEPT-303", "High-Risk Obstetrics & Gynecology", "HOSP-003"],
      ["DEPT-401", "Critical Care (Multidisciplinary ICU)", "HOSP-004"],
      ["DEPT-402", "Burn & Reconstructive Surgery", "HOSP-004"],
      ["DEPT-403", "Nephrology & Emergency Dialysis", "HOSP-004"],
      ["DEPT-404", "Orthopedic & Spine Trauma", "HOSP-004"],
    ];
    for (const d of departments) insertDept.run(...d);

    const insertPatient = db.prepare(
      "INSERT INTO Patient (patient_id, patient_name, age, gender, contact_number, national_id_or_mrn) VALUES (?, ?, ?, ?, ?, ?)"
    );
    const patients: Array<[string, string, number, string, string, string]> = [
      ["PAT-5A10C2E1", "Muhammad Tariq Mehmood", 58, "Male", "+92-300-5518290", "MRN-CGH-88219"],
      ["PAT-7B22D9F4", "Zainab Bibi", 31, "Female", "+92-321-9841120", "MRN-CGH-88405"],
      ["PAT-3C41E7A8", "Usman Ghani", 44, "Male", "+92-333-4109283", "MRN-MCN-10492"],
      ["PAT-9D82F1B2", "Fatima Noor", 6, "Female", "+92-301-7723410", "MRN-CTH-55210"],
      ["PAT-4E19A3C7", "Imran Qureshi", 63, "Male", "+92-345-8812093", "MRN-RCW-22190"],
      ["PAT-2F64B8D1", "Sadia Rehman", 27, "Female", "+92-312-4490123", "MRN-CGH-88912"],
      ["PAT-8A35C6E9", "Abdul Rauf", 51, "Male", "+92-302-6671829", "MRN-MCN-10911"],
      ["PAT-1B44E9A2", "Hassan Ali Raza", 39, "Male", "+92-300-4419201", "MRN-CGH-89104"],
      ["PAT-6C73F1D5", "Khadija Sultana", 67, "Female", "+92-322-7190442", "MRN-CGH-89218"],
      ["PAT-2D89A4B7", "Faisal Mehmood", 49, "Male", "+92-334-5591820", "MRN-CGH-89350"],
      ["PAT-4F12C8E3", "Nadia Parveen", 29, "Female", "+92-311-8834012", "MRN-MCN-11024"],
      ["PAT-7E56B2A9", "Salman Haider", 55, "Male", "+92-346-2109843", "MRN-MCN-11180"],
      ["PAT-9A21D6C4", "Amina Khatoon", 72, "Female", "+92-303-9912045", "MRN-MCN-11295"],
      ["PAT-3B68E1F7", "Bilal Ahmad Khan", 34, "Male", "+92-321-6049182", "MRN-MCN-11402"],
      ["PAT-5C90A7D2", "Hira Siddiqui", 24, "Female", "+92-332-7740192", "MRN-RCW-22410"],
      ["PAT-8D14F3B6", "Hamza Yousaf", 2, "Male", "+92-300-8123904", "MRN-RCW-22588"],
      ["PAT-1E47C9A5", "Rubina Shaheen", 36, "Female", "+92-315-4920183", "MRN-RCW-22701"],
      ["PAT-6F82B5D8", "Zeeshan Akram", 42, "Male", "+92-333-9081247", "MRN-RCW-22849"],
      ["PAT-2A93E4C1", "Mahnoor Zahid", 8, "Female", "+92-301-3349182", "MRN-RCW-22990"],
      ["PAT-4B18D7F3", "Naveed Anjum", 61, "Male", "+92-345-6619028", "MRN-CTH-55402"],
      ["PAT-7C39A1E6", "Samina Gul", 47, "Female", "+92-320-5190284", "MRN-CTH-55519"],
      ["PAT-9E61B8D4", "Waqas Javed", 28, "Male", "+92-313-7401928", "MRN-CTH-55680"],
      ["PAT-1F74C2A9", "Tahira Begum", 69, "Female", "+92-302-8849102", "MRN-CTH-55791"],
      ["PAT-5D25E6B3", "Asadullah Shah", 53, "Male", "+92-331-2298401", "MRN-CTH-55904"],
    ];
    for (const p of patients) insertPatient.run(...p);

    const now = Date.now();
    const hoursAgo = (h: number) => new Date(now - h * 3600_000);
    const stamp = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

    const refs: Array<{
      id: string;
      patient: string;
      from: string;
      to: string;
      dept: string;
      at: Date;
      urgency: Urgency;
      cond: string;
      reason: string;
      clinical: string;
      inv: string;
      meds: string;
      proc: string;
      notes: string;
      by: string;
      toName: string;
      deptName: string;
      fromName: string;
      pName: string;
      delivered?: number;
      escalationReason?: string;
      escalationBy?: string;
    }> = [
      // --- Outgoing from HOSP-001 (6) ---
      {
        id: `REF-${stamp(hoursAgo(120))}-A1042C`,
        patient: "PAT-5A10C2E1",
        from: "HOSP-001",
        to: "HOSP-002",
        dept: "DEPT-202",
        at: hoursAgo(120),
        urgency: "EMERGENCY",
        cond: "Acute anterior wall STEMI with persistent retrosternal chest pain for 2 hours.",
        reason: "Requires immediate primary PCI; no cath lab available at referring facility.",
        clinical: "BP 145/90 mmHg, HR 104 bpm, SpO2 96% on 2L O2, RR 22/min.",
        inv: "12-lead ECG: ST elevation >3 mm in V1-V4. Troponin-I 4.8 ng/mL.",
        meds: "Aspirin 300 mg PO, Ticagrelor 180 mg PO, Heparin 5000 IU IV, Morphine 4 mg IV.",
        proc: "Bilateral 18G IV cannulation, continuous cardiac monitoring, O2 therapy.",
        notes: "Stabilized for cardiac ambulance transfer.",
        by: "Dr. Sarah Ahmed",
        fromName: "City General Hospital",
        toName: "Metro Cardiac & Neuro Institute",
        deptName: "Interventional Cath Lab",
        pName: "Muhammad Tariq Mehmood",
      },
      {
        id: `REF-${stamp(hoursAgo(96))}-B1089D`,
        patient: "PAT-7B22D9F4",
        from: "HOSP-001",
        to: "HOSP-003",
        dept: "DEPT-303",
        at: hoursAgo(96),
        urgency: "URGENT",
        cond: "34-week gestation with severe pre-eclampsia (BP 175/115 mmHg) and persistent headache.",
        reason: "Requires high-risk maternal-fetal care with level-III NICU backup.",
        clinical: "BP 160/105 mmHg post-labetalol, HR 92 bpm, FHR 146 bpm reactive.",
        inv: "Hb 10.8 g/dL, platelets 118,000/uL, urine protein +3, OB ultrasound normal.",
        meds: "Magnesium sulfate 4 g IV loading + 1 g/hr, labetalol 20 mg IV, dexamethasone 6 mg IM.",
        proc: "Foley catheterization with hourly urine output, IV line secured.",
        notes: "MgSO4 infusion running during transfer.",
        by: "Dr. Sarah Ahmed",
        fromName: "City General Hospital",
        toName: "Regional Children & Women Hospital",
        deptName: "High-Risk Obstetrics & Gynecology",
        pName: "Zainab Bibi",
      },
      {
        id: `REF-${stamp(hoursAgo(78))}-F4185B`,
        patient: "PAT-2F64B8D1",
        from: "HOSP-001",
        to: "HOSP-004",
        dept: "DEPT-402",
        at: hoursAgo(78),
        urgency: "URGENT",
        cond: "22% TBSA partial-to-full thickness thermal burns of upper torso and arms.",
        reason: "Requires specialized Burn & Reconstructive Surgery unit.",
        clinical: "BP 114/72 mmHg, HR 112 bpm, SpO2 98% on room air, no airway soot.",
        inv: "CBC, electrolytes, renal function baseline drawn; Hb 12.9 g/dL.",
        meds: "Ringer's lactate per Parkland formula, Morphine 5 mg IV, Tetanus toxoid IM.",
        proc: "Sterile cling-film burn dressing, Foley catheter placed.",
        notes: "Urine output >40 mL/hr maintained.",
        by: "Dr. Sarah Ahmed",
        fromName: "City General Hospital",
        toName: "Central Tertiary Care Center",
        deptName: "Burn & Reconstructive Surgery",
        pName: "Sadia Rehman",
      },
      {
        id: `REF-${stamp(hoursAgo(60))}-H1104E`,
        patient: "PAT-1B44E9A2",
        from: "HOSP-001",
        to: "HOSP-002",
        dept: "DEPT-201",
        at: hoursAgo(60),
        urgency: "ROUTINE",
        cond: "Recurrent symptomatic atrial fibrillation requiring inpatient cardioversion & EP evaluation.",
        reason: "Requires specialized Cardiology & CCU monitoring and electrophysiology consult.",
        clinical: "BP 128/80 mmHg, HR 118 bpm irregularly irregular, SpO2 97%.",
        inv: "ECG: AFib with RVR. Echo: EF 50%, mild LA enlargement. TSH normal.",
        meds: "Metoprolol 50 mg PO BID, Apixaban 5 mg PO BID.",
        proc: "Rate control achieved prior to transfer.",
        notes: "Elective cardiology transfer with complete echo report.",
        by: "Dr. Sarah Ahmed",
        fromName: "City General Hospital",
        toName: "Metro Cardiac & Neuro Institute",
        deptName: "Cardiology & CCU",
        pName: "Hassan Ali Raza",
      },
      {
        id: `REF-${stamp(hoursAgo(36))}-H1105F`,
        patient: "PAT-6C73F1D5",
        from: "HOSP-001",
        to: "HOSP-004",
        dept: "DEPT-401",
        at: hoursAgo(36),
        urgency: "EMERGENCY",
        cond: "Septic shock secondary to bilateral severe community-acquired pneumonia.",
        reason: "Requires multidisciplinary ICU ventilator support and invasive hemodynamic monitoring.",
        clinical: "BP 92/58 mmHg on norepinephrine 0.12 mcg/kg/min, HR 122 bpm, SpO2 91% on NRB.",
        inv: "Lactate 4.6 mmol/L, WBC 22,800/uL, Procalcitonin 14.2 ng/mL, CXR bilateral infiltrates.",
        meds: "Piperacillin-tazobactam 4.5 g IV, Levofloxacin 750 mg IV, Norepinephrine infusion.",
        proc: "Right internal jugular central venous catheter, arterial line, Foley catheter.",
        notes: "ICU bed confirmed with receiving critical care team.",
        by: "Dr. Sarah Ahmed",
        fromName: "City General Hospital",
        toName: "Central Tertiary Care Center",
        deptName: "Critical Care (Multidisciplinary ICU)",
        pName: "Khadija Sultana",
        escalationReason: "All 8 multidisciplinary ICU ventilators currently occupied; patient stabilized in ED resuscitation bay pending immediate step-down transfer.",
        escalationBy: "Dr. Bilal Mansoor",
      },
      {
        id: `REF-${stamp(hoursAgo(14))}-H1106A`,
        patient: "PAT-2D89A4B7",
        from: "HOSP-001",
        to: "HOSP-003",
        dept: "DEPT-301",
        at: hoursAgo(14),
        urgency: "ROUTINE",
        cond: "Adolescent congenital hemolytic anemia requiring specialized hematology workup.",
        reason: "Referred for specialized pediatric/adolescent hematology evaluation.",
        clinical: "BP 110/70 mmHg, HR 86 bpm, mild scleral icterus, splenomegaly 3 cm.",
        inv: "Hb 8.4 g/dL, Reticulocytes 6.8%, LDH 610 U/L, Direct Coombs negative.",
        meds: "Folic acid 5 mg PO daily.",
        proc: "Peripheral blood smear and osmotic fragility sample sent.",
        notes: "Stable for routine daytime admission.",
        by: "Dr. Sarah Ahmed",
        fromName: "City General Hospital",
        toName: "Regional Children & Women Hospital",
        deptName: "Pediatrics",
        pName: "Faisal Mehmood",
        delivered: 0,
      },

      // --- Outgoing from HOSP-002 (6) ---
      {
        id: `REF-${stamp(hoursAgo(110))}-C1120E`,
        patient: "PAT-3C41E7A8",
        from: "HOSP-002",
        to: "HOSP-001",
        dept: "DEPT-103",
        at: hoursAgo(110),
        urgency: "URGENT",
        cond: "Acute perforated appendicitis with localized right iliac fossa peritonitis.",
        reason: "Requires urgent appendectomy; referring institute has no general surgery service.",
        clinical: "Temp 38.6 °C, BP 122/78 mmHg, HR 108 bpm. Guarding at McBurney's point.",
        inv: "WBC 17,400/uL, CRP 112 mg/L. CT: inflamed appendix (13 mm) with free air.",
        meds: "Ceftriaxone 2 g IV, metronidazole 500 mg IV, paracetamol 1 g IV.",
        proc: "NPO, IV fluid resuscitation, nasogastric decompression.",
        notes: "Cardiac clearance confirmed.",
        by: "Dr. Kamran Siddiqui",
        fromName: "Metro Cardiac & Neuro Institute",
        toName: "City General Hospital",
        deptName: "General Surgery",
        pName: "Usman Ghani",
      },
      {
        id: `REF-${stamp(hoursAgo(84))}-G5290C`,
        patient: "PAT-8A35C6E9",
        from: "HOSP-002",
        to: "HOSP-004",
        dept: "DEPT-403",
        at: hoursAgo(84),
        urgency: "ROUTINE",
        cond: "Stage 5 CKD with arteriovenous fistula dysfunction requiring scheduled dialysis.",
        reason: "Routine nephrology & dialysis access revision at tertiary nephrology center.",
        clinical: "BP 138/84 mmHg, HR 76 bpm, afebrile, euvolemic.",
        inv: "Creatinine 7.4 mg/dL, K+ 4.9 mEq/L, Hb 9.6 g/dL.",
        meds: "Amlodipine 5 mg PO, Sevelamer 800 mg PO.",
        proc: "Baseline AVF Doppler ultrasound completed.",
        notes: "Elective transfer for nephrology admission.",
        by: "Dr. Kamran Siddiqui",
        fromName: "Metro Cardiac & Neuro Institute",
        toName: "Central Tertiary Care Center",
        deptName: "Nephrology & Emergency Dialysis",
        pName: "Abdul Rauf",
      },
      {
        id: `REF-${stamp(hoursAgo(68))}-M2101B`,
        patient: "PAT-4F12C8E3",
        from: "HOSP-002",
        to: "HOSP-001",
        dept: "DEPT-102",
        at: hoursAgo(68),
        urgency: "ROUTINE",
        cond: "Uncontrolled Type 2 Diabetes Mellitus with recurrent ketosis (non-acidotic) post-cardiac workup.",
        reason: "Acute coronary syndrome ruled out; requires inpatient Internal Medicine glycemic stabilization.",
        clinical: "BP 126/78 mmHg, HR 84 bpm, BMI 29, afebrile.",
        inv: "HbA1c 11.4%, Blood glucose 312 mg/dL, arterial pH 7.36, Troponin negative x2.",
        meds: "Basal-bolus insulin regimen initiated, Normal Saline 1L IV.",
        proc: "Serial capillary glucose monitoring every 2 hours.",
        notes: "Transferred with full cardiology clearance notes.",
        by: "Dr. Kamran Siddiqui",
        fromName: "Metro Cardiac & Neuro Institute",
        toName: "City General Hospital",
        deptName: "Internal Medicine",
        pName: "Nadia Parveen",
      },
      {
        id: `REF-${stamp(hoursAgo(44))}-M2102C`,
        patient: "PAT-7E56B2A9",
        from: "HOSP-002",
        to: "HOSP-001",
        dept: "DEPT-101",
        at: hoursAgo(44),
        urgency: "EMERGENCY",
        cond: "Polytrauma following high-velocity motor vehicle collision brought initially to cardiac ER.",
        reason: "Requires Level-I Emergency & Trauma surgical resuscitation and chest tube management.",
        clinical: "BP 102/66 mmHg, HR 118 bpm, SpO2 94% on O2, right rib fractures 4-7 with pneumothorax.",
        inv: "eFAST positive for right pneumothorax, negative pericardial effusion; Hb 11.2 g/dL.",
        meds: "Tranexamic acid 1 g IV, Fentanyl 50 mcg IV, Ringer's lactate 1L IV.",
        proc: "Needle decompression followed by 28Fr right intercostal chest drain, cervical collar.",
        notes: "Trauma team pre-notified for immediate bay reception.",
        by: "Dr. Kamran Siddiqui",
        fromName: "Metro Cardiac & Neuro Institute",
        toName: "City General Hospital",
        deptName: "Emergency & Trauma",
        pName: "Salman Haider",
      },
      {
        id: `REF-${stamp(hoursAgo(22))}-M2103D`,
        patient: "PAT-9A21D6C4",
        from: "HOSP-002",
        to: "HOSP-003",
        dept: "DEPT-303",
        at: hoursAgo(22),
        urgency: "URGENT",
        cond: "Post-menopausal severe dysfunctional uterine bleeding on dual antiplatelet therapy.",
        reason: "Requires urgent gynecological evaluation and intrauterine balloon tamponade.",
        clinical: "BP 108/68 mmHg, HR 102 bpm, pallor present.",
        inv: "Hb 8.1 g/dL, INR 1.1, Pelvic US: endometrial thickness 16 mm.",
        meds: "Tranexamic acid 1 g IV, 1 unit PRBC transfused.",
        proc: "Cross-match 2 additional units PRBC, cardiology antiplatelet hold plan attached.",
        notes: "Cardiology advises resuming clopidogrel 24h after hemostasis.",
        by: "Dr. Kamran Siddiqui",
        fromName: "Metro Cardiac & Neuro Institute",
        toName: "Regional Children & Women Hospital",
        deptName: "High-Risk Obstetrics & Gynecology",
        pName: "Amina Khatoon",
      },
      {
        id: `REF-${stamp(hoursAgo(8))}-M2104E`,
        patient: "PAT-3B68E1F7",
        from: "HOSP-002",
        to: "HOSP-004",
        dept: "DEPT-404",
        at: hoursAgo(8),
        urgency: "URGENT",
        cond: "Unstable L1 burst fracture with mild bilateral lower-limb paresthesia after fall from height.",
        reason: "Requires specialized Orthopedic & Spine Trauma decompression and pedicle screw fixation.",
        clinical: "BP 124/80 mmHg, HR 88 bpm, power 4/5 bilateral lower limbs, intact sphincter tone.",
        inv: "CT Thoracolumbar Spine: L1 burst fracture with 30% canal retropulsion.",
        meds: "Ketorolac 30 mg IV, Pantoprazole 40 mg IV, Dexamethasone 8 mg IV.",
        proc: "Strict log-roll precautions, thoracolumbar brace applied.",
        notes: "MRI images uploaded and sent on CD with patient.",
        by: "Dr. Kamran Siddiqui",
        fromName: "Metro Cardiac & Neuro Institute",
        toName: "Central Tertiary Care Center",
        deptName: "Orthopedic & Spine Trauma",
        pName: "Bilal Ahmad Khan",
      },

      // --- Outgoing from HOSP-003 (6) ---
      {
        id: `REF-${stamp(hoursAgo(102))}-E3092A`,
        patient: "PAT-4E19A3C7",
        from: "HOSP-003",
        to: "HOSP-002",
        dept: "DEPT-203",
        at: hoursAgo(102),
        urgency: "EMERGENCY",
        cond: "Acute ischemic stroke (left hemiparesis & dysarthria, onset 90 mins ago).",
        reason: "Within thrombolysis window; requires specialized Stroke Unit & Neuro-ICU.",
        clinical: "BP 168/94 mmHg, HR 82 bpm, NIHSS 11, GCS 14/15.",
        inv: "Non-contrast CT Head: no acute hemorrhage. Blood glucose 118 mg/dL, INR 1.0.",
        meds: "Normal saline 500 mL IV, no antiplatelets given pending thrombolysis review.",
        proc: "Two 18G IV lines placed, head elevated 30 degrees.",
        notes: "CT film and lab printout sent with ambulance.",
        by: "Dr. Ayesha Tariq",
        fromName: "Regional Children & Women Hospital",
        toName: "Metro Cardiac & Neuro Institute",
        deptName: "Neurology & Stroke Unit",
        pName: "Imran Qureshi",
      },
      {
        id: `REF-${stamp(hoursAgo(74))}-R3101A`,
        patient: "PAT-5C90A7D2",
        from: "HOSP-003",
        to: "HOSP-001",
        dept: "DEPT-104",
        at: hoursAgo(74),
        urgency: "URGENT",
        cond: "Peripartum cardiomyopathy 10 days postpartum with NYHA Class III dyspnea.",
        reason: "Requires inpatient adult Cardiology heart-failure optimization and telemetry.",
        clinical: "BP 104/68 mmHg, HR 110 bpm, SpO2 93% on 3L O2, bilateral basal crackles.",
        inv: "Echo: LVEF 32%, global hypokinesia. NT-proBNP 3,850 pg/mL.",
        meds: "Furosemide 40 mg IV, Carvedilol 3.125 mg PO, Enoxaparin 40 mg SC.",
        proc: "Diuresis of 900 mL achieved over 4 hours prior to transfer.",
        notes: "Neonate stable with family; mother transferred for cardiac care.",
        by: "Dr. Ayesha Tariq",
        fromName: "Regional Children & Women Hospital",
        toName: "City General Hospital",
        deptName: "Cardiology",
        pName: "Hira Siddiqui",
      },
      {
        id: `REF-${stamp(hoursAgo(52))}-R3102B`,
        patient: "PAT-8D14F3B6",
        from: "HOSP-003",
        to: "HOSP-004",
        dept: "DEPT-402",
        at: hoursAgo(52),
        urgency: "EMERGENCY",
        cond: "Pediatric scald burn (18% TBSA) involving anterior chest and right forearm.",
        reason: "Requires specialized pediatric Burn & Reconstructive Surgery care.",
        clinical: "HR 142 bpm, SpO2 99% on O2, capillary refill <2 sec, weight 13 kg.",
        inv: "Hb 11.8 g/dL, Na+ 137 mEq/L, K+ 4.2 mEq/L.",
        meds: "Ringer's lactate maintenance + Parkland resuscitation, Paracetamol 195 mg IV.",
        proc: "Cool saline initial first aid, sterile non-adherent dressing, 22G IV cannula.",
        notes: "Parents accompanying patient in ambulance.",
        by: "Dr. Ayesha Tariq",
        fromName: "Regional Children & Women Hospital",
        toName: "Central Tertiary Care Center",
        deptName: "Burn & Reconstructive Surgery",
        pName: "Hamza Yousaf",
      },
      {
        id: `REF-${stamp(hoursAgo(30))}-R3103C`,
        patient: "PAT-1E47C9A5",
        from: "HOSP-003",
        to: "HOSP-001",
        dept: "DEPT-103",
        at: hoursAgo(30),
        urgency: "ROUTINE",
        cond: "Symptomatic cholelithiasis with resolved biliary colic post-delivery.",
        reason: "Requires elective laparoscopic cholecystectomy under General Surgery.",
        clinical: "BP 118/74 mmHg, HR 78 bpm, afebrile, soft abdomen.",
        inv: "Abdominal US: multiple gallstones, CBD 4 mm, normal LFTs and amylase.",
        meds: "Drotaverine 40 mg PO PRN, Omeprazole 20 mg PO.",
        proc: "Pre-anesthesia baseline labs completed.",
        notes: "Cleared by obstetrics for elective general surgical admission.",
        by: "Dr. Ayesha Tariq",
        fromName: "Regional Children & Women Hospital",
        toName: "City General Hospital",
        deptName: "General Surgery",
        pName: "Rubina Shaheen",
      },
      {
        id: `REF-${stamp(hoursAgo(18))}-R3104D`,
        patient: "PAT-6F82B5D8",
        from: "HOSP-003",
        to: "HOSP-002",
        dept: "DEPT-204",
        at: hoursAgo(18),
        urgency: "EMERGENCY",
        cond: "Subarachnoid hemorrhage (Hunt & Hess Grade II) with sudden thunderclap headache.",
        reason: "Requires Neuro-ICU nimodipine protocol and CT angiography / neurovascular coiling.",
        clinical: "BP 152/88 mmHg, HR 74 bpm, GCS 15/15, mild nuchal rigidity, pupils equal and reactive.",
        inv: "CT Brain: hyperdensity in basal cisterns and Sylvian fissure.",
        meds: "Nimodipine 60 mg PO, Labetalol 10 mg IV, Levetiracetam 500 mg IV, Ondansetron 4 mg IV.",
        proc: "Arterial line radial, strict BP target <140 systolic maintained.",
        notes: "DICOM study transferred on USB with ambulance team.",
        by: "Dr. Ayesha Tariq",
        fromName: "Regional Children & Women Hospital",
        toName: "Metro Cardiac & Neuro Institute",
        deptName: "Neuro-ICU",
        pName: "Zeeshan Akram",
        escalationReason: "Neuro-ICU isolation bed undergoing terminal decontamination; patient received directly in Stroke/Neuro-HDU monitored bed with neurosurgeon at bedside.",
        escalationBy: "Dr. Kamran Siddiqui",
      },
      {
        id: `REF-${stamp(hoursAgo(5))}-R3105E`,
        patient: "PAT-2A93E4C1",
        from: "HOSP-003",
        to: "HOSP-004",
        dept: "DEPT-403",
        at: hoursAgo(5),
        urgency: "URGENT",
        cond: "Acute post-streptococcal glomerulonephritis with oliguria and volume overload.",
        reason: "Requires Nephrology & Emergency Dialysis evaluation for acute kidney injury.",
        clinical: "BP 142/92 mmHg, HR 104 bpm, periorbital edema, urine output 0.3 mL/kg/hr.",
        inv: "Creatinine 3.1 mg/dL, BUN 68 mg/dL, K+ 5.8 mEq/L, ASO titer elevated, C3 low.",
        meds: "Furosemide 20 mg IV, Calcium gluconate 10% IV, Nifedipine 5 mg PO.",
        proc: "Strict fluid balance chart and urinary catheter in situ.",
        notes: "Urgent nephrology bed requested.",
        by: "Dr. Ayesha Tariq",
        fromName: "Regional Children & Women Hospital",
        toName: "Central Tertiary Care Center",
        deptName: "Nephrology & Emergency Dialysis",
        pName: "Mahnoor Zahid",
      },

      // --- Outgoing from HOSP-004 (6) ---
      {
        id: `REF-${stamp(hoursAgo(90))}-D2041F`,
        patient: "PAT-9D82F1B2",
        from: "HOSP-004",
        to: "HOSP-003",
        dept: "DEPT-301",
        at: hoursAgo(90),
        urgency: "EMERGENCY",
        cond: "Pediatric status epilepticus refractory to first-line benzodiazepine.",
        reason: "Requires pediatric neurology & PICU/pediatric inpatient management.",
        clinical: "Temp 39.2 °C, HR 138 bpm, SpO2 94% on 4L O2, post-ictal drowsiness.",
        inv: "Blood glucose 98 mg/dL, Na+ 136 mEq/L, Ca2+ 9.1 mg/dL.",
        meds: "Midazolam 2 mg IV, Levetiracetam 40 mg/kg IV loading, Paracetamol 15 mg/kg IV.",
        proc: "Airway suctioned, high-flow O2 mask, peripheral IV line.",
        notes: "Seizure terminated 25 minutes ago; continuous monitoring during transfer.",
        by: "Dr. Bilal Mansoor",
        fromName: "Central Tertiary Care Center",
        toName: "Regional Children & Women Hospital",
        deptName: "Pediatrics",
        pName: "Fatima Noor",
      },
      {
        id: `REF-${stamp(hoursAgo(64))}-T4101A`,
        patient: "PAT-4B18D7F3",
        from: "HOSP-004",
        to: "HOSP-002",
        dept: "DEPT-201",
        at: hoursAgo(64),
        urgency: "URGENT",
        cond: "Symptomatic complete heart block (3rd-degree AV block) with bradycardia 36 bpm.",
        reason: "Requires permanent pacemaker implantation at Cardiology & CCU.",
        clinical: "BP 106/64 mmHg, HR 38 bpm on transcutaneous pacing standby, alert.",
        inv: "ECG: AV dissociation with ventricular escape at 36 bpm. K+ 4.3 mEq/L, Troponin normal.",
        meds: "Atropine 0.5 mg IV trial (no response), Dopamine infusion 5 mcg/kg/min.",
        proc: "Transcutaneous pacing pads applied and tested.",
        notes: "Cardiac ambulance with paramedic and pacing monitor.",
        by: "Dr. Bilal Mansoor",
        fromName: "Central Tertiary Care Center",
        toName: "Metro Cardiac & Neuro Institute",
        deptName: "Cardiology & CCU",
        pName: "Naveed Anjum",
      },
      {
        id: `REF-${stamp(hoursAgo(40))}-T4102B`,
        patient: "PAT-7C39A1E6",
        from: "HOSP-004",
        to: "HOSP-001",
        dept: "DEPT-102",
        at: hoursAgo(40),
        urgency: "ROUTINE",
        cond: "Step-down post-ICU recovery from severe dengue fever with resolving thrombocytopenia.",
        reason: "Completed ICU phase; referred to Internal Medicine ward for step-down inpatient observation.",
        clinical: "BP 118/76 mmHg, HR 80 bpm, afebrile for 36 hours, hematocrit stable.",
        inv: "Platelets 64,000/uL (rising trend from 22,000/uL), HCT 39%, LFTs mildly elevated.",
        meds: "Oral hydration solución, Paracetamol PRN.",
        proc: "Central line removed prior to step-down transfer; peripheral cannula retained.",
        notes: "Complete ICU discharge summary attached.",
        by: "Dr. Bilal Mansoor",
        fromName: "Central Tertiary Care Center",
        toName: "City General Hospital",
        deptName: "Internal Medicine",
        pName: "Samina Gul",
      },
      {
        id: `REF-${stamp(hoursAgo(26))}-T4103C`,
        patient: "PAT-9E61B8D4",
        from: "HOSP-004",
        to: "HOSP-001",
        dept: "DEPT-101",
        at: hoursAgo(26),
        urgency: "URGENT",
        cond: "Compound tibiofibular fracture stabilized externally, requiring vascular-trauma co-management.",
        reason: "Transferred to Emergency & Trauma for combined vascular-orthopedic observation.",
        clinical: "BP 120/76 mmHg, HR 90 bpm, dorsalis pedis pulse palpable +1, warm toes.",
        inv: "CT Angiogram right lower limb: patent anterior tibial artery with focal spasm.",
        meds: "Cefazolin 2 g IV, Gentamicin 80 mg IV, Enoxaparin 40 mg SC, Morphine 4 mg IV.",
        proc: "Wound washout and spanning external fixator applied.",
        notes: "Hourly distal neurovascular checks advised.",
        by: "Dr. Bilal Mansoor",
        fromName: "Central Tertiary Care Center",
        toName: "City General Hospital",
        deptName: "Emergency & Trauma",
        pName: "Waqas Javed",
      },
      {
        id: `REF-${stamp(hoursAgo(12))}-T4104D`,
        patient: "PAT-1F74C2A9",
        from: "HOSP-004",
        to: "HOSP-002",
        dept: "DEPT-202",
        at: hoursAgo(12),
        urgency: "EMERGENCY",
        cond: "NSTEMI with refractory angina and dynamic ST depression in lateral leads.",
        reason: "High GRACE score (>140); requires urgent coronary angiography at Interventional Cath Lab.",
        clinical: "BP 136/82 mmHg, HR 94 bpm, SpO2 97% on room air.",
        inv: "Troponin-I 3.2 ng/mL, ECG: 2 mm ST depression in V5-V6, I, aVL.",
        meds: "Aspirin 300 mg, Clopidogrel 300 mg, Enoxaparin 60 mg SC, Nitroglycerin IV infusion.",
        proc: "Continuous 12-lead ST-segment telemetry.",
        notes: "Cath lab team alerted prior to departure.",
        by: "Dr. Bilal Mansoor",
        fromName: "Central Tertiary Care Center",
        toName: "Metro Cardiac & Neuro Institute",
        deptName: "Interventional Cath Lab",
        pName: "Tahira Begum",
        delivered: 0,
      },
      {
        id: `REF-${stamp(hoursAgo(2))}-T4105E`,
        patient: "PAT-5D25E6B3",
        from: "HOSP-004",
        to: "HOSP-003",
        dept: "DEPT-302",
        at: hoursAgo(2),
        urgency: "EMERGENCY",
        cond: "Preterm neonate (29 weeks, 1.15 kg) born via emergency C-section in maternal trauma unit.",
        reason: "Requires Level-III Neonatal ICU (NICU) surfactant therapy and mechanical ventilation.",
        clinical: "HR 148 bpm, SpO2 91% on transport incubator CPAP FiO2 40%, temp 36.7 °C.",
        inv: "Cord blood gas pH 7.26, blood glucose 62 mg/dL.",
        meds: "Ampicillin + Gentamicin first dose IV, Vitamin K 0.5 mg IM, D10W infusion.",
        proc: "Umbilical venous catheter secured, neonatal transport incubator.",
        notes: "Accompanied by neonatal transport nurse and respiratory therapist.",
        by: "Dr. Bilal Mansoor",
        fromName: "Central Tertiary Care Center",
        toName: "Regional Children & Women Hospital",
        deptName: "Neonatal ICU (NICU)",
        pName: "Asadullah Shah (Neonate)",
      },
    ];

    const insertReferral = db.prepare(`
      INSERT INTO Referral (
        referral_id, patient_id, referring_hospital_id, receiving_hospital_id,
        destination_department_id, referral_date, urgency, presenting_condition,
        referral_reason, clinical_details, investigations_done, medications_given,
        procedures_performed, clinical_notes, submitted_by_incharge, notification_delivered,
        escalation_exception_reason, escalation_recorded_by, escalation_recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertNotification = db.prepare(`
      INSERT INTO Notification (notification_id, referral_id, receiving_hospital_id, message, is_read, delivery_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertAudit = db.prepare(`
      INSERT INTO AuditLog (audit_id, action, actor_hospital_id, actor_incharge, target_id, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    let auditSeq = 1;
    refs.forEach((r, idx) => {
      const iso = r.at.toISOString();
      const delivered = r.delivered ?? 1;
      const escAt = r.escalationReason ? new Date(r.at.getTime() + 1800_000).toISOString() : null;
      insertReferral.run(
        r.id, r.patient, r.from, r.to, r.dept, iso, r.urgency,
        r.cond, r.reason, r.clinical, r.inv, r.meds, r.proc, r.notes, r.by,
        delivered,
        r.escalationReason ?? null,
        r.escalationBy ?? null,
        escAt
      );
      insertNotification.run(
        `NOTIF-SEED${String(idx + 1).padStart(4, "0")}`,
        r.id,
        r.to,
        `${r.urgency} referral ${r.id} from ${r.fromName} for ${r.pName} → ${r.deptName}.`,
        idx < 10 ? 1 : 0,
        delivered ? "DELIVERED" : "FAILED",
        iso
      );
      insertAudit.run(
        `AUD-SEED${String(auditSeq++).padStart(4, "0")}`,
        "REFERRAL_CREATED",
        r.from,
        r.by,
        r.id,
        `Submitted ${r.urgency} referral ${r.id} to ${r.toName} (${r.deptName}).`,
        iso
      );
      insertAudit.run(
        `AUD-SEED${String(auditSeq++).padStart(4, "0")}`,
        delivered ? "NOTIFICATION_DELIVERED" : "NOTIFICATION_FAILED",
        r.from,
        r.by,
        r.id,
        delivered
          ? `Notification delivered to ${r.toName} (${r.deptName}).`
          : `Notification dispatch to ${r.toName} failed; queued for manual retry.`,
        iso
      );
      if (r.escalationReason && r.escalationBy && escAt) {
        insertAudit.run(
          `AUD-SEED${String(auditSeq++).padStart(4, "0")}`,
          "ESCALATION_EXCEPTION_RECORDED",
          r.to,
          r.escalationBy,
          r.id,
          `Clinical escalation exception recorded: ${r.escalationReason}`,
          escAt
        );
      }
    });
  });

  initializeSchema(db);
}

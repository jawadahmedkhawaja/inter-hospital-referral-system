import type { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import crypto from "node:crypto";
import { FallbackDatabaseSync } from "./sqlite-fallback.ts";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Role = "HOSPITAL_INCHARGE" | "NETWORK_ADMIN";
export type Urgency = "ROUTINE" | "URGENT" | "EMERGENCY";
export type ReferralStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export interface HospitalRecord {
  hospital_id: string;
  hospital_name: string;
  hospital_location: string;
  hospital_image: string | null;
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
  status: ReferralStatus;
  response_note: string | null;
  responded_by: string | null;
  responded_at: string | null;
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
  referring_hospital_image: string | null;
  referring_incharge: string;
  receiving_hospital_name: string;
  receiving_hospital_location: string;
  receiving_hospital_image: string | null;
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

    const hosp1 = globalForDb.ihprasDb
      .prepare("SELECT hospital_name, hospital_image FROM Hospital WHERE hospital_id = 'HOSP-001'")
      .get() as unknown as { hospital_name: string; hospital_image: string | null } | undefined;

    const { statusCnt } = globalForDb.ihprasDb
      .prepare("SELECT COUNT(*) AS statusCnt FROM Referral WHERE status IN ('ACCEPTED', 'REJECTED')")
      .get() as unknown as { statusCnt: number };

    if (cnt === 0 || (hosp1 && (hosp1.hospital_name === "City General Hospital" || !hosp1.hospital_image)) || statusCnt === 0) {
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
          .prepare("SELECT hospital_id, password_hash FROM Hospital WHERE hospital_id IN ('HOSP-001', 'HOSP-002', 'HOSP-003')")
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
      hospital_image TEXT,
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
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
      response_note TEXT,
      responded_by TEXT,
      responded_at TEXT,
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

  try {
    const cols = db.prepare("PRAGMA table_info(Hospital)").all() as unknown as Array<{ name: string }>;
    if (cols.length > 0 && !cols.some((c) => c.name === "hospital_image")) {
      db.exec("ALTER TABLE Hospital ADD COLUMN hospital_image TEXT;");
    }
    const refCols = db.prepare("PRAGMA table_info(Referral)").all() as unknown as Array<{ name: string }>;
    if (refCols.length > 0) {
      if (!refCols.some((c) => c.name === "status")) {
        db.exec("ALTER TABLE Referral ADD COLUMN status TEXT NOT NULL DEFAULT 'PENDING';");
      }
      if (!refCols.some((c) => c.name === "response_note")) {
        db.exec("ALTER TABLE Referral ADD COLUMN response_note TEXT;");
      }
      if (!refCols.some((c) => c.name === "responded_by")) {
        db.exec("ALTER TABLE Referral ADD COLUMN responded_by TEXT;");
      }
      if (!refCols.some((c) => c.name === "responded_at")) {
        db.exec("ALTER TABLE Referral ADD COLUMN responded_at TEXT;");
      }
    }
  } catch {
    // Ignore on fallback engine
  }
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
      INSERT INTO Hospital (hospital_id, hospital_name, hospital_location, hospital_image, incharge, incharge_email, password_hash, role, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'HOSPITAL_INCHARGE', 1)
    `);

    const hospitals: Array<[string, string, string, string, string, string]> = [
      [
        "HOSP-001",
        "CMH MZD",
        "Muzaffarabad, AJK",
        "/hospitals/cmh-mzd.jpg",
        "Dr. Sarah Ahmed",
        process.env.DEMO_HOSP_1_EMAIL || "incharge@cmhmzd.org",
      ],
      [
        "HOSP-002",
        "DHQ Athmuqam",
        "Athmuqam, District Neelum AJK",
        "/hospitals/dhq-athmuqam.jpg",
        "Dr. Kamran Siddiqui",
        process.env.DEMO_HOSP_2_EMAIL || "incharge@dhqathmuqam.org",
      ],
      [
        "HOSP-003",
        "DHQ Keil",
        "Keil, District Neelum AJK",
        "/hospitals/dhq-keil.jpg",
        "Dr. Ayesha Tariq",
        process.env.DEMO_HOSP_3_EMAIL || "incharge@dhqkeil.org",
      ],
    ];
    for (const [id, name, loc, img, incharge, email] of hospitals) {
      insertHospital.run(id, name, loc, img, incharge, email.trim().toLowerCase(), hashPassword(hospPassword));
    }

    const insertDept = db.prepare("INSERT INTO Department (dept_id, dept_name, hospital_id) VALUES (?, ?, ?)");
    const departments: Array<[string, string, string]> = [
      ["DEPT-101", "Emergency & Trauma", "HOSP-001"],
      ["DEPT-102", "Cardiology & CCU", "HOSP-001"],
      ["DEPT-103", "General Surgery & Orthopedics", "HOSP-001"],
      ["DEPT-104", "Internal Medicine & ICU", "HOSP-001"],
      ["DEPT-105", "Neurosurgery & Stroke Care", "HOSP-001"],
      ["DEPT-201", "Emergency & Triage", "HOSP-002"],
      ["DEPT-202", "Internal Medicine", "HOSP-002"],
      ["DEPT-203", "Pediatrics & Neonatal Care", "HOSP-002"],
      ["DEPT-204", "Obstetrics & Gynecology", "HOSP-002"],
      ["DEPT-301", "Emergency & Acute Care", "HOSP-003"],
      ["DEPT-302", "Primary Surgery & Stabilization", "HOSP-003"],
      ["DEPT-303", "Maternal & Child Health", "HOSP-003"],
      ["DEPT-304", "Orthopedics & Mountain Trauma", "HOSP-003"],
    ];
    for (const d of departments) insertDept.run(...d);

    const insertPatient = db.prepare(
      "INSERT INTO Patient (patient_id, patient_name, age, gender, contact_number, national_id_or_mrn) VALUES (?, ?, ?, ?, ?, ?)"
    );
    const patients: Array<[string, string, number, string, string, string]> = [
      ["PAT-5A10C2E1", "Muhammad Tariq Mehmood", 58, "Male", "+92-300-5518290", "MRN-CMH-88219"],
      ["PAT-7B22D9F4", "Zainab Bibi", 31, "Female", "+92-321-9841120", "MRN-KEIL-41205"],
      ["PAT-3C41E7A8", "Usman Ghani", 44, "Male", "+92-333-4109283", "MRN-ATH-10492"],
      ["PAT-9D82F1B2", "Fatima Noor", 6, "Female", "+92-301-7723410", "MRN-KEIL-55210"],
      ["PAT-4E19A3C7", "Imran Qureshi", 63, "Male", "+92-345-8812093", "MRN-ATH-22190"],
      ["PAT-2F64B8D1", "Sadia Rehman", 27, "Female", "+92-312-4490123", "MRN-CMH-88912"],
      ["PAT-8A35C6E9", "Abdul Rauf", 51, "Male", "+92-302-6671829", "MRN-ATH-10911"],
      ["PAT-1B44E9A2", "Hassan Ali Raza", 39, "Male", "+92-300-4419201", "MRN-CMH-89104"],
      ["PAT-6C73F1D5", "Khadija Sultana", 67, "Female", "+92-322-7190442", "MRN-KEIL-89218"],
      ["PAT-2D89A4B7", "Faisal Mehmood", 14, "Male", "+92-334-5591820", "MRN-CMH-89350"],
      ["PAT-4F12C8E3", "Nadia Parveen", 29, "Female", "+92-311-8834012", "MRN-KEIL-11024"],
      ["PAT-7E56B2A9", "Salman Haider", 55, "Male", "+92-346-2109843", "MRN-KEIL-11180"],
      ["PAT-9A21D6C4", "Amina Khatoon", 34, "Female", "+92-303-9912045", "MRN-ATH-11295"],
      ["PAT-3B68E1F7", "Bilal Ahmad Khan", 38, "Male", "+92-321-6049182", "MRN-ATH-11402"],
      ["PAT-5C90A7D2", "Hira Siddiqui", 24, "Female", "+92-332-7740192", "MRN-CMH-22410"],
      ["PAT-8D14F3B6", "Hamza Yousaf", 19, "Male", "+92-300-8123904", "MRN-CMH-22588"],
      ["PAT-1E47C9A5", "Rubina Shaheen", 36, "Female", "+92-315-4920183", "MRN-ATH-22701"],
      ["PAT-6F82B5D8", "Zeeshan Akram", 42, "Male", "+92-333-9081247", "MRN-KEIL-22849"],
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
      status?: ReferralStatus;
      responseNote?: string;
      respondedBy?: string;
      escalationReason?: string;
      escalationBy?: string;
    }> = [
      // --- Outgoing from HOSP-001 (CMH MZD) — 6 ---
      {
        id: `REF-${stamp(hoursAgo(118))}-A1042C`,
        patient: "PAT-2F64B8D1",
        from: "HOSP-001",
        to: "HOSP-002",
        dept: "DEPT-202",
        at: hoursAgo(118),
        urgency: "ROUTINE",
        cond: "Step-down post-ICU recovery from community-acquired pneumonia, afebrile on oral antibiotics.",
        reason: "Completed tertiary respiratory care; transferred to DHQ Athmuqam Internal Medicine closer to family.",
        clinical: "BP 118/76 mmHg, HR 78 bpm, SpO2 97% on room air, afebrile for 48 hours.",
        inv: "CXR clearing basal consolidation; WBC normalized at 8,400/uL; CRP 12 mg/L.",
        meds: "Co-amoxiclav 625 mg PO TID, Paracetamol 500 mg PO PRN.",
        proc: "O2 weaned off 24h prior to discharge-transfer; IV cannula retained.",
        notes: "Full inpatient course summary sent with ambulance.",
        by: "Dr. Sarah Ahmed",
        fromName: "CMH MZD",
        toName: "DHQ Athmuqam",
        deptName: "Internal Medicine",
        pName: "Sadia Rehman",
        status: "ACCEPTED",
        respondedBy: "Dr. Kamran Siddiqui",
        responseNote: "Bed reserved in Medical Ward; respiratory step-down protocol ready.",
      },
      {
        id: `REF-${stamp(hoursAgo(94))}-B1089D`,
        patient: "PAT-5C90A7D2",
        from: "HOSP-001",
        to: "HOSP-003",
        dept: "DEPT-303",
        at: hoursAgo(94),
        urgency: "URGENT",
        cond: "Post-cesarean section day 4 with mild surgical site induration needing supervised maternal care.",
        reason: "Mother requested transfer near upper Neelum residence with daily obstetric dressing & neonate monitoring.",
        clinical: "BP 116/74 mmHg, HR 86 bpm, Temp 37.2 °C, uterine fundus firm below umbilicus.",
        inv: "Hb 10.6 g/dL, WBC 11,200/uL, wound swab sent.",
        meds: "Cefuroxime 500 mg PO BID, Iron + Folic acid daily, Ibuprofen 400 mg TID.",
        proc: "Sterile dressing changed before departure.",
        notes: "Neonate healthy and breastfeeding well.",
        by: "Dr. Sarah Ahmed",
        fromName: "CMH MZD",
        toName: "DHQ Keil",
        deptName: "Maternal & Child Health",
        pName: "Hira Siddiqui",
        status: "ACCEPTED",
        respondedBy: "Dr. Ayesha Tariq",
        responseNote: "Maternal ward bed confirmed with daily surgical dressing team.",
      },
      {
        id: `REF-${stamp(hoursAgo(76))}-F4185B`,
        patient: "PAT-2D89A4B7",
        from: "HOSP-001",
        to: "HOSP-002",
        dept: "DEPT-203",
        at: hoursAgo(76),
        urgency: "ROUTINE",
        cond: "Adolescent congenital hemolytic anemia post-transfusion stabilization.",
        reason: "Requires district pediatric follow-up and serial hemoglobin monitoring at DHQ Athmuqam.",
        clinical: "BP 110/70 mmHg, HR 84 bpm, mild pallor resolved post-PRBC, spleen 2 cm.",
        inv: "Post-transfusion Hb 10.9 g/dL, Reticulocytes 5.4%, LDH 420 U/L.",
        meds: "Folic acid 5 mg PO daily, Oral multivitamins.",
        proc: "1 unit cross-matched PRBC transfused without reaction.",
        notes: "Follow-up hematology plan enclosed.",
        by: "Dr. Sarah Ahmed",
        fromName: "CMH MZD",
        toName: "DHQ Athmuqam",
        deptName: "Pediatrics & Neonatal Care",
        pName: "Faisal Mehmood",
        status: "REJECTED",
        respondedBy: "Dr. Kamran Siddiqui",
        responseNote: "Pediatric hematology isolation ward temporarily at capacity; manage routine follow-up outpatient and reschedule in 48 hours.",
      },
      {
        id: `REF-${stamp(hoursAgo(54))}-H1104E`,
        patient: "PAT-8D14F3B6",
        from: "HOSP-001",
        to: "HOSP-003",
        dept: "DEPT-304",
        at: hoursAgo(54),
        urgency: "ROUTINE",
        cond: "Day-6 post-ORIF right distal femur fracture, mobilizing non-weight-bearing on crutches.",
        reason: "Transferred to DHQ Keil Orthopedics & Mountain Trauma for suture inspection and physiotherapy.",
        clinical: "BP 120/76 mmHg, HR 78 bpm, intact distal pulses and sensation, clean dry wound.",
        inv: "Post-op AP/Lateral femur X-rays show anatomical reduction and stable plate fixation.",
        meds: "Cefadroxil 500 mg PO BID, Paracetamol 1 g PRN, Enoxaparin prophylaxis completed.",
        proc: "Dry sterile dressing over lateral thigh incision.",
        notes: "Non-weight bearing for 6 weeks; suture removal due on day 14.",
        by: "Dr. Sarah Ahmed",
        fromName: "CMH MZD",
        toName: "DHQ Keil",
        deptName: "Orthopedics & Mountain Trauma",
        pName: "Hamza Yousaf",
        status: "PENDING",
      },
      {
        id: `REF-${stamp(hoursAgo(28))}-H1105F`,
        patient: "PAT-1B44E9A2",
        from: "HOSP-001",
        to: "HOSP-002",
        dept: "DEPT-201",
        at: hoursAgo(28),
        urgency: "URGENT",
        cond: "Post-renal colic ureteric stent placement with flank discomfort en route home.",
        reason: "Urgent reassessment and analgesia / hydration at DHQ Athmuqam Emergency & Triage.",
        clinical: "BP 130/82 mmHg, HR 92 bpm, afebrile, mild right costovertebral angle tenderness.",
        inv: "KUB X-ray stent in good position, Urine R/E trace blood, Creatinine 1.1 mg/dL.",
        meds: "Tamsulosin 0.4 mg OD, Ketorolac 30 mg IV given, 1L Normal Saline infusing.",
        proc: "20G IV cannula secured.",
        notes: "Alerted receiving emergency desk; manual phone backup advised if retry needed.",
        by: "Dr. Sarah Ahmed",
        fromName: "CMH MZD",
        toName: "DHQ Athmuqam",
        deptName: "Emergency & Triage",
        pName: "Hassan Ali Raza",
        delivered: 0,
        status: "PENDING",
      },
      {
        id: `REF-${stamp(hoursAgo(12))}-H1106A`,
        patient: "PAT-6C73F1D5",
        from: "HOSP-001",
        to: "HOSP-003",
        dept: "DEPT-302",
        at: hoursAgo(12),
        urgency: "EMERGENCY",
        cond: "Post-laparotomy adhesive ileus symptoms arising during return travel through upper Neelum.",
        reason: "Immediate surgical decompression and IV resuscitation at DHQ Keil Primary Surgery.",
        clinical: "BP 108/68 mmHg, HR 104 bpm, mild abdominal distension, sluggish bowel sounds.",
        inv: "Erect abdominal film shows 2 dilated small-bowel loops; K+ 3.8 mEq/L.",
        meds: "Ringer's lactate 1L IV, Ondansetron 4 mg IV, Pantoprazole 40 mg IV.",
        proc: "16Fr nasogastric tube placed to low intermittent drainage.",
        notes: "Keep NPO; surgical team briefed by phone.",
        by: "Dr. Sarah Ahmed",
        fromName: "CMH MZD",
        toName: "DHQ Keil",
        deptName: "Primary Surgery & Stabilization",
        pName: "Khadija Sultana",
        status: "ACCEPTED",
        respondedBy: "Dr. Ayesha Tariq",
        responseNote: "Admitted to High-Dependency Stabilization Bay; surgical team standing by.",
        escalationReason: "Primary operating suite undergoing emergency obstetric procedure; patient admitted straight to High-Dependency Stabilization Bay under attending surgeon.",
        escalationBy: "Dr. Ayesha Tariq",
      },

      // --- Outgoing from HOSP-002 (DHQ Athmuqam) — 6 ---
      {
        id: `REF-${stamp(hoursAgo(110))}-C1120E`,
        patient: "PAT-5A10C2E1",
        from: "HOSP-002",
        to: "HOSP-001",
        dept: "DEPT-102",
        at: hoursAgo(110),
        urgency: "EMERGENCY",
        cond: "Acute anterior wall STEMI with severe retrosternal chest pain for 2 hours.",
        reason: "Requires immediate Cardiology & CCU primary PCI at CMH MZD; cath lab unavailable at DHQ.",
        clinical: "BP 145/90 mmHg, HR 104 bpm, SpO2 96% on 2L O2, RR 22/min.",
        inv: "12-lead ECG: ST elevation >3 mm in V1-V4. Troponin-I 4.8 ng/mL.",
        meds: "Aspirin 300 mg PO, Ticagrelor 180 mg PO, Heparin 5000 IU IV, Morphine 4 mg IV.",
        proc: "Bilateral 18G IV cannulation, continuous cardiac monitoring, O2 therapy.",
        notes: "Transferred via cardiac ambulance on Neelum Highway.",
        by: "Dr. Kamran Siddiqui",
        fromName: "DHQ Athmuqam",
        toName: "CMH MZD",
        deptName: "Cardiology & CCU",
        pName: "Muhammad Tariq Mehmood",
        status: "ACCEPTED",
        respondedBy: "Dr. Sarah Ahmed",
        responseNote: "Cath lab & CCU team activated for primary PCI arrival.",
      },
      {
        id: `REF-${stamp(hoursAgo(84))}-G5290C`,
        patient: "PAT-4E19A3C7",
        from: "HOSP-002",
        to: "HOSP-001",
        dept: "DEPT-105",
        at: hoursAgo(84),
        urgency: "EMERGENCY",
        cond: "Acute ischemic stroke (left hemiparesis & dysarthria, onset 90 mins ago).",
        reason: "Requires urgent Neurosurgery & Stroke Care imaging & thrombolysis assessment at CMH MZD.",
        clinical: "BP 168/94 mmHg, HR 82 bpm, NIHSS 11, GCS 14/15.",
        inv: "Fingerstick glucose 118 mg/dL, INR 1.0, ECG normal sinus rhythm.",
        meds: "Normal saline 500 mL IV, no antiplatelets given pending urgent CT Brain.",
        proc: "Two 18G IV lines placed, head elevated 30 degrees.",
        notes: "Stroke team pre-alerted for direct CT bay arrival.",
        by: "Dr. Kamran Siddiqui",
        fromName: "DHQ Athmuqam",
        toName: "CMH MZD",
        deptName: "Neurosurgery & Stroke Care",
        pName: "Imran Qureshi",
        status: "ACCEPTED",
        respondedBy: "Dr. Sarah Ahmed",
        responseNote: "Direct CT stroke pathway cleared; neurology registrar waiting at ER.",
      },
      {
        id: `REF-${stamp(hoursAgo(66))}-M2101B`,
        patient: "PAT-3C41E7A8",
        from: "HOSP-002",
        to: "HOSP-001",
        dept: "DEPT-103",
        at: hoursAgo(66),
        urgency: "URGENT",
        cond: "Acute perforated appendicitis with localized right iliac fossa peritonitis.",
        reason: "Requires urgent tertiary General Surgery & laparoscopic intervention at CMH MZD.",
        clinical: "Temp 38.6 °C, BP 122/78 mmHg, HR 108 bpm. Rebound guarding at McBurney's point.",
        inv: "WBC 17,400/uL, Ultrasound shows perforated appendix with free fluid.",
        meds: "Ceftriaxone 2 g IV, Metronidazole 500 mg IV, Paracetamol 1 g IV.",
        proc: "NPO, IV fluid resuscitation, nasogastric decompression.",
        notes: "Transferred with baseline labs and consent.",
        by: "Dr. Kamran Siddiqui",
        fromName: "DHQ Athmuqam",
        toName: "CMH MZD",
        deptName: "General Surgery & Orthopedics",
        pName: "Usman Ghani",
        status: "PENDING",
      },
      {
        id: `REF-${stamp(hoursAgo(42))}-M2102C`,
        patient: "PAT-3B68E1F7",
        from: "HOSP-002",
        to: "HOSP-003",
        dept: "DEPT-301",
        at: hoursAgo(42),
        urgency: "URGENT",
        cond: "High-altitude cold injury & mild hypothermia following trekking rescue above Sharda.",
        reason: "Acute rewarming stabilization & frostbite monitoring near patient's unit in DHQ Keil.",
        clinical: "Core temp 34.4 °C, BP 112/72 mmHg, HR 64 bpm, pale numb toes bilaterally.",
        inv: "ECG mild Osborne J-waves, glucose 104 mg/dL, electrolytes normal.",
        meds: "Warmed Normal Saline 1L IV, Paracetamol 1 g IV, Tetanus toxoid IM.",
        proc: "Passive & active external thermal blankets applied.",
        notes: "Rewarming in progress during ambulance transport.",
        by: "Dr. Kamran Siddiqui",
        fromName: "DHQ Athmuqam",
        toName: "DHQ Keil",
        deptName: "Emergency & Acute Care",
        pName: "Bilal Ahmad Khan",
        status: "ACCEPTED",
        respondedBy: "Dr. Ayesha Tariq",
        responseNote: "Warming bay ready in Emergency & Acute Care.",
      },
      {
        id: `REF-${stamp(hoursAgo(20))}-M2103D`,
        patient: "PAT-9A21D6C4",
        from: "HOSP-002",
        to: "HOSP-003",
        dept: "DEPT-303",
        at: hoursAgo(20),
        urgency: "ROUTINE",
        cond: "Severe gestational iron-deficiency anemia at 30 weeks responding to IV iron sucrose.",
        reason: "Continuation of antenatal monitoring and second IV iron dose at DHQ Keil Maternal & Child Health.",
        clinical: "BP 110/70 mmHg, HR 88 bpm, FHR 144 bpm, conjunctival pallor.",
        inv: "Hb 8.2 g/dL, Ferritin 9 ng/mL, Platelets 210,000/uL.",
        meds: "IV Iron Sucrose 200 mg first dose completed, Folic acid 5 mg PO.",
        proc: "Antenatal ultrasound normal fetal growth for dates.",
        notes: "Next iron infusion scheduled at DHQ Keil.",
        by: "Dr. Kamran Siddiqui",
        fromName: "DHQ Athmuqam",
        toName: "DHQ Keil",
        deptName: "Maternal & Child Health",
        pName: "Amina Khatoon",
        delivered: 0,
        status: "PENDING",
      },
      {
        id: `REF-${stamp(hoursAgo(8))}-M2104E`,
        patient: "PAT-1E47C9A5",
        from: "HOSP-002",
        to: "HOSP-003",
        dept: "DEPT-304",
        at: hoursAgo(8),
        urgency: "URGENT",
        cond: "Closed bimalleolar right ankle fracture reduced under sedation in ED.",
        reason: "Requires DHQ Keil Orthopedics & Mountain Trauma cast check and elevation monitoring.",
        clinical: "BP 122/78 mmHg, HR 80 bpm, dorsalis pedis pulse intact, capillary refill <2s.",
        inv: "Post-reduction ankle X-ray shows satisfactory mortise alignment.",
        meds: "Ketorolac 30 mg IV, Cefazolin 1 g IV.",
        proc: "Below-knee padded backslab applied; limb elevated.",
        notes: "Follow-up swelling check required in 24 hours.",
        by: "Dr. Kamran Siddiqui",
        fromName: "DHQ Athmuqam",
        toName: "DHQ Keil",
        deptName: "Orthopedics & Mountain Trauma",
        pName: "Rubina Shaheen",
        status: "REJECTED",
        respondedBy: "Dr. Ayesha Tariq",
        responseNote: "Portable X-ray unit undergoing calibration today; keep elevated locally or divert to CMH MZD orthopedic clinic if compartment swelling develops.",
      },

      // --- Outgoing from HOSP-003 (DHQ Keil) — 6 ---
      {
        id: `REF-${stamp(hoursAgo(102))}-E3092A`,
        patient: "PAT-7E56B2A9",
        from: "HOSP-003",
        to: "HOSP-001",
        dept: "DEPT-101",
        at: hoursAgo(102),
        urgency: "EMERGENCY",
        cond: "Polytrauma following mountain road landslide vehicle collision; right rib fractures 4-7 with pneumothorax.",
        reason: "Requires Level-I Emergency & Trauma surgical resuscitation and thoracic team at CMH MZD.",
        clinical: "BP 102/66 mmHg, HR 118 bpm, SpO2 94% on O2, subcutaneous emphysema right chest.",
        inv: "Chest X-ray: right pneumothorax lung re-expanding post-drain; Hb 11.2 g/dL.",
        meds: "Tranexamic acid 1 g IV, Fentanyl 50 mcg IV, Ringer's lactate 1L IV.",
        proc: "28Fr right intercostal chest drain secured to underwater seal, cervical collar.",
        notes: "Medevac transfer to CMH MZD trauma bay.",
        by: "Dr. Ayesha Tariq",
        fromName: "DHQ Keil",
        toName: "CMH MZD",
        deptName: "Emergency & Trauma",
        pName: "Salman Haider",
        status: "ACCEPTED",
        respondedBy: "Dr. Sarah Ahmed",
        responseNote: "Trauma Resuscitation Bay 1 and thoracic surgery team notified.",
      },
      {
        id: `REF-${stamp(hoursAgo(70))}-R3101A`,
        patient: "PAT-6F82B5D8",
        from: "HOSP-003",
        to: "HOSP-001",
        dept: "DEPT-104",
        at: hoursAgo(70),
        urgency: "EMERGENCY",
        cond: "Septic shock secondary to severe bilateral winter pneumonia.",
        reason: "Requires Internal Medicine & ICU ventilator support and invasive monitoring at CMH MZD.",
        clinical: "BP 92/58 mmHg on norepinephrine infusion, HR 122 bpm, SpO2 91% on NRB mask.",
        inv: "Lactate 4.6 mmol/L, WBC 22,800/uL, CXR bilateral lower-zone infiltrates.",
        meds: "Piperacillin-tazobactam 4.5 g IV, Levofloxacin 750 mg IV, Norepinephrine infusion.",
        proc: "Right internal jugular central venous line and Foley catheter placed.",
        notes: "Continuous vasopressor pump accompanied by ICU technician.",
        by: "Dr. Ayesha Tariq",
        fromName: "DHQ Keil",
        toName: "CMH MZD",
        deptName: "Internal Medicine & ICU",
        pName: "Zeeshan Akram",
        status: "ACCEPTED",
        respondedBy: "Dr. Sarah Ahmed",
        responseNote: "Accepted into HDU Bed-2 with intensivist bedside supervision.",
        escalationReason: "Primary ICU isolation room undergoing terminal sterilization; patient admitted directly to CMH MZD High-Dependency Unit Bed-2 with intensivist bedside.",
        escalationBy: "Dr. Sarah Ahmed",
      },
      {
        id: `REF-${stamp(hoursAgo(48))}-R3102B`,
        patient: "PAT-8A35C6E9",
        from: "HOSP-003",
        to: "HOSP-001",
        dept: "DEPT-102",
        at: hoursAgo(48),
        urgency: "URGENT",
        cond: "Symptomatic complete heart block (3rd-degree AV block) with ventricular rate 36 bpm.",
        reason: "Requires urgent permanent pacemaker implantation at CMH MZD Cardiology & CCU.",
        clinical: "BP 106/64 mmHg, HR 38 bpm on transcutaneous pacing standby, alert and oriented.",
        inv: "ECG: complete AV dissociation at 36 bpm; K+ 4.3 mEq/L, Troponin negative.",
        meds: "Atropine 0.5 mg IV trial, Dopamine infusion 5 mcg/kg/min maintaining perfusion.",
        proc: "Transcutaneous pacing pads applied and tested prior to departure.",
        notes: "Cardiac monitor + pacing escort onboard.",
        by: "Dr. Ayesha Tariq",
        fromName: "DHQ Keil",
        toName: "CMH MZD",
        deptName: "Cardiology & CCU",
        pName: "Abdul Rauf",
        status: "PENDING",
      },
      {
        id: `REF-${stamp(hoursAgo(30))}-R3103C`,
        patient: "PAT-7B22D9F4",
        from: "HOSP-003",
        to: "HOSP-002",
        dept: "DEPT-204",
        at: hoursAgo(30),
        urgency: "EMERGENCY",
        cond: "34-week gestation with severe pre-eclampsia (BP 175/115 mmHg) and persistent headache.",
        reason: "Requires comprehensive EmONC & Obstetrics unit at DHQ Athmuqam immediately down-valley.",
        clinical: "BP 160/105 mmHg post-labetalol, HR 92 bpm, FHR 146 bpm reactive.",
        inv: "Hb 10.8 g/dL, platelets 118,000/uL, urine dipstick protein +3.",
        meds: "Magnesium sulfate 4 g IV loading + 1 g/hr, Labetalol 20 mg IV, Dexamethasone 6 mg IM.",
        proc: "Foley catheterization with hourly urine output, IV line secured.",
        notes: "MgSO4 maintenance infusion running during transfer to DHQ Athmuqam.",
        by: "Dr. Ayesha Tariq",
        fromName: "DHQ Keil",
        toName: "DHQ Athmuqam",
        deptName: "Obstetrics & Gynecology",
        pName: "Zainab Bibi",
        status: "ACCEPTED",
        respondedBy: "Dr. Kamran Siddiqui",
        responseNote: "Obstetric HDU and on-call gynecologist alerted for urgent admission.",
      },
      {
        id: `REF-${stamp(hoursAgo(16))}-R3104D`,
        patient: "PAT-9D82F1B2",
        from: "HOSP-003",
        to: "HOSP-002",
        dept: "DEPT-203",
        at: hoursAgo(16),
        urgency: "EMERGENCY",
        cond: "Pediatric status epilepticus refractory to initial rectal diazepam.",
        reason: "Requires DHQ Athmuqam Pediatrics & Neonatal Care inpatient monitoring.",
        clinical: "Temp 39.2 °C, HR 138 bpm, SpO2 94% on 4L O2, post-ictal drowsiness.",
        inv: "Blood glucose 98 mg/dL, Na+ 136 mEq/L, Ca2+ 9.1 mg/dL.",
        meds: "Midazolam 2 mg IV, Levetiracetam 40 mg/kg IV loading, Paracetamol 15 mg/kg IV.",
        proc: "Airway suctioned, high-flow O2 mask, peripheral IV line secured.",
        notes: "Seizure terminated 20 minutes prior to ambulance departure.",
        by: "Dr. Ayesha Tariq",
        fromName: "DHQ Keil",
        toName: "DHQ Athmuqam",
        deptName: "Pediatrics & Neonatal Care",
        pName: "Fatima Noor",
        status: "PENDING",
      },
      {
        id: `REF-${stamp(hoursAgo(4))}-R3105E`,
        patient: "PAT-4F12C8E3",
        from: "HOSP-003",
        to: "HOSP-002",
        dept: "DEPT-202",
        at: hoursAgo(4),
        urgency: "ROUTINE",
        cond: "Uncontrolled Type 2 Diabetes Mellitus with persistent hyperglycemia (>300 mg/dL).",
        reason: "Requires inpatient Internal Medicine insulin titration and dietetics at DHQ Athmuqam.",
        clinical: "BP 128/80 mmHg, HR 82 bpm, afebrile, hydrated.",
        inv: "HbA1c 11.2%, Fasting blood glucose 314 mg/dL, arterial pH 7.37, urine ketones negative.",
        meds: "Basal-bolus insulin started, Normal Saline 1L IV.",
        proc: "Two-hourly capillary glucose log attached.",
        notes: "Patient stable for daytime ward admission.",
        by: "Dr. Ayesha Tariq",
        fromName: "DHQ Keil",
        toName: "DHQ Athmuqam",
        deptName: "Internal Medicine",
        pName: "Nadia Parveen",
        status: "REJECTED",
        respondedBy: "Dr. Kamran Siddiqui",
        responseNote: "Internal Medicine endocrine bay full today; outpatient insulin titration protocol recommended with follow-up in 48 hours.",
      },
    ];

    const insertReferral = db.prepare(`
      INSERT INTO Referral (
        referral_id, patient_id, referring_hospital_id, receiving_hospital_id,
        destination_department_id, referral_date, urgency, presenting_condition,
        referral_reason, clinical_details, investigations_done, medications_given,
        procedures_performed, clinical_notes, submitted_by_incharge, notification_delivered,
        status, response_note, responded_by, responded_at,
        escalation_exception_reason, escalation_recorded_by, escalation_recorded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    let notifSeq = 1;
    refs.forEach((r) => {
      const iso = r.at.toISOString();
      const delivered = r.delivered ?? 1;
      const status: ReferralStatus = r.status ?? "PENDING";
      const respondedAt = status !== "PENDING" ? new Date(r.at.getTime() + 1200_000).toISOString() : null;
      const respondedBy = status !== "PENDING" ? (r.respondedBy ?? null) : null;
      const responseNote = status !== "PENDING" ? (r.responseNote ?? null) : null;
      const escAt = r.escalationReason ? new Date(r.at.getTime() + 1800_000).toISOString() : null;

      insertReferral.run(
        r.id, r.patient, r.from, r.to, r.dept, iso, r.urgency,
        r.cond, r.reason, r.clinical, r.inv, r.meds, r.proc, r.notes, r.by,
        delivered,
        status,
        responseNote,
        respondedBy,
        respondedAt,
        r.escalationReason ?? null,
        r.escalationBy ?? null,
        escAt
      );
      insertNotification.run(
        `NOTIF-SEED${String(notifSeq++).padStart(4, "0")}`,
        r.id,
        r.to,
        `${r.urgency} referral ${r.id} from ${r.fromName} for ${r.pName} → ${r.deptName}.`,
        status === "PENDING" ? 0 : 1,
        delivered ? "DELIVERED" : "FAILED",
        iso
      );
      if (status !== "PENDING" && respondedAt && respondedBy) {
        const decisionVerb = status === "ACCEPTED" ? "ACCEPTED" : "REJECTED";
        insertNotification.run(
          `NOTIF-SEED${String(notifSeq++).padStart(4, "0")}`,
          r.id,
          r.from,
          `${decisionVerb}: ${r.toName} ${status.toLowerCase()} referral ${r.id} (${r.pName})${responseNote ? ` — ${responseNote}` : ""}`,
          status === "REJECTED" ? 0 : 1,
          "DELIVERED",
          respondedAt
        );
      }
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
      if (status !== "PENDING" && respondedAt && respondedBy) {
        insertAudit.run(
          `AUD-SEED${String(auditSeq++).padStart(4, "0")}`,
          status === "ACCEPTED" ? "REFERRAL_ACCEPTED" : "REFERRAL_REJECTED",
          r.to,
          respondedBy,
          r.id,
          `${status === "ACCEPTED" ? "Accepted" : "Rejected"} referral ${r.id} from ${r.fromName}${responseNote ? `: ${responseNote}` : "."}`,
          respondedAt
        );
      }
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

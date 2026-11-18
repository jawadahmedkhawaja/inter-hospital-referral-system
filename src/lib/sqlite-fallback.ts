import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  AdminRecord,
  AuditLogRecord,
  DepartmentRecord,
  HospitalRecord,
  NotificationRecord,
  ReferralFullView,
  ReferralRecord,
} from "./db.ts";

interface PatientRow {
  patient_id: string;
  patient_name: string;
  age: number;
  gender: string;
  contact_number: string;
  national_id_or_mrn: string | null;
}

interface StoreState {
  Admin: AdminRecord[];
  Hospital: HospitalRecord[];
  Department: DepartmentRecord[];
  Patient: PatientRow[];
  Referral: ReferralRecord[];
  Notification: NotificationRecord[];
  AuditLog: AuditLogRecord[];
}

function emptyStore(): StoreState {
  return {
    Admin: [],
    Hospital: [],
    Department: [],
    Patient: [],
    Referral: [],
    Notification: [],
    AuditLog: [],
  };
}

/**
 * Pure-TypeScript SQLite-compatible fallback engine used automatically when
 * the host Node.js runtime does not provide `node:sqlite` (e.g. Node 18/20 on Vercel).
 */
export class FallbackDatabaseSync {
  private store: StoreState = emptyStore();
  private filePath: string;
  private inTx = false;

  constructor() {
    this.filePath = path.join(os.tmpdir(), "hospital_referral_fallback.json");
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, "utf8");
        const parsed = JSON.parse(raw) as Partial<StoreState>;
        if (parsed && Array.isArray(parsed.Hospital)) {
          this.store = { ...emptyStore(), ...parsed };
        }
      }
    } catch {
      this.store = emptyStore();
    }
  }

  private persist(): void {
    if (this.inTx) return;
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.store), "utf8");
    } catch {
      // Ignore write errors in read-only environments; in-memory state remains active.
    }
  }

  exec(sql: string): void {
    const upper = sql.toUpperCase();
    if (upper.includes("BEGIN")) {
      this.inTx = true;
      return;
    }
    if (upper.includes("COMMIT") || upper.includes("ROLLBACK")) {
      this.inTx = false;
      this.persist();
      return;
    }
    const tables: Array<keyof StoreState> = [
      "AuditLog",
      "Notification",
      "Referral",
      "Patient",
      "Department",
      "Hospital",
      "Admin",
    ];
    let changed = false;
    for (const t of tables) {
      if (new RegExp(`DELETE\\s+FROM\\s+${t}\\b`, "i").test(sql)) {
        this.store[t] = [] as never;
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  private buildFullView(r: ReferralRecord): ReferralFullView | undefined {
    const p = this.store.Patient.find((x) => x.patient_id === r.patient_id);
    const hRef = this.store.Hospital.find((x) => x.hospital_id === r.referring_hospital_id);
    const hRec = this.store.Hospital.find((x) => x.hospital_id === r.receiving_hospital_id);
    const d = this.store.Department.find((x) => x.dept_id === r.destination_department_id);
    if (!p || !hRef || !hRec || !d) return undefined;
    return {
      ...r,
      patient_name: p.patient_name,
      patient_age: p.age,
      patient_gender: p.gender,
      patient_contact: p.contact_number,
      patient_mrn: p.national_id_or_mrn,
      referring_hospital_name: hRef.hospital_name,
      referring_hospital_location: hRef.hospital_location,
      referring_hospital_image: hRef.hospital_image ?? null,
      referring_incharge: hRef.incharge,
      receiving_hospital_name: hRec.hospital_name,
      receiving_hospital_location: hRec.hospital_location,
      receiving_hospital_image: hRec.hospital_image ?? null,
      receiving_incharge: hRec.incharge,
      destination_department_name: d.dept_name,
    };
  }

  prepare(sql: string) {
    const norm = sql.replace(/\s+/g, " ").trim();

    return {
      get: (...args: unknown[]): unknown => {
        // 1. Counts
        if (/SELECT COUNT\(\*\) AS cnt FROM Hospital/i.test(norm)) {
          return { cnt: this.store.Hospital.length };
        }
        if (/SELECT COUNT\(\*\) AS adminCnt FROM Admin/i.test(norm)) {
          return { adminCnt: this.store.Admin.length };
        }
        if (/SELECT COUNT\(\*\) AS statusCnt FROM Referral WHERE status IN \('ACCEPTED', 'REJECTED'\)/i.test(norm)) {
          return {
            statusCnt: this.store.Referral.filter((r) => r.status === "ACCEPTED" || r.status === "REJECTED").length,
          };
        }
        if (/SELECT COUNT\(\*\) AS cnt FROM Referral WHERE destination_department_id = \?/i.test(norm)) {
          const deptId = String(args[0] ?? "");
          return { cnt: this.store.Referral.filter((r) => r.destination_department_id === deptId).length };
        }

        // 2. ID existence checks
        const idCheck = norm.match(/^SELECT 1 AS found FROM (\w+) WHERE (\w+) = \?$/i);
        if (idCheck) {
          const [, table, col] = idCheck;
          const rows = (this.store[table as keyof StoreState] as unknown as Array<Record<string, unknown>>) ?? [];
          return rows.some((r) => r[col] === args[0]) ? { found: 1 } : undefined;
        }

        // 3. Admin queries
        if (/SELECT \* FROM Admin WHERE admin_id = 'ADM-001'/i.test(norm)) {
          return this.store.Admin.find((a) => a.admin_id === "ADM-001");
        }
        if (/SELECT \* FROM Admin WHERE admin_email = \?/i.test(norm)) {
          const email = String(args[0] ?? "").toLowerCase();
          return this.store.Admin.find((a) => a.admin_email.toLowerCase() === email);
        }
        if (/SELECT \* FROM Admin WHERE admin_id = \? AND is_active = 1/i.test(norm)) {
          return this.store.Admin.find((a) => a.admin_id === args[0] && a.is_active === 1);
        }

        // 4. Hospital queries
        if (/SELECT hospital_name, hospital_image FROM Hospital WHERE hospital_id = 'HOSP-001'/i.test(norm)) {
          const found = this.store.Hospital.find((h) => h.hospital_id === "HOSP-001");
          return found ? { hospital_name: found.hospital_name, hospital_image: found.hospital_image ?? null } : undefined;
        }
        if (/SELECT \* FROM Hospital WHERE incharge_email = \?/i.test(norm)) {
          const email = String(args[0] ?? "").toLowerCase();
          return this.store.Hospital.find((h) => h.incharge_email.toLowerCase() === email);
        }
        if (/SELECT \* FROM Hospital WHERE hospital_id = \? AND is_active = 1 AND role = 'HOSPITAL_INCHARGE'/i.test(norm)) {
          return this.store.Hospital.find(
            (h) => h.hospital_id === args[0] && h.is_active === 1 && h.role === "HOSPITAL_INCHARGE"
          );
        }
        if (/SELECT \* FROM Hospital WHERE hospital_id = \? AND is_active = 1/i.test(norm)) {
          return this.store.Hospital.find((h) => h.hospital_id === args[0] && h.is_active === 1);
        }
        if (/SELECT hospital_id FROM Hospital WHERE hospital_id = \? AND role = 'HOSPITAL_INCHARGE'/i.test(norm)) {
          const found = this.store.Hospital.find((h) => h.hospital_id === args[0] && h.role === "HOSPITAL_INCHARGE");
          return found ? { hospital_id: found.hospital_id } : undefined;
        }
        if (/SELECT \* FROM Hospital WHERE hospital_id = \?/i.test(norm)) {
          return this.store.Hospital.find((h) => h.hospital_id === args[0]);
        }
        if (/SELECT 1 AS found FROM Hospital WHERE incharge_email = \? COLLATE NOCASE AND hospital_id <> \?/i.test(norm)) {
          const email = String(args[0] ?? "").toLowerCase();
          const exceptId = String(args[1] ?? "");
          return this.store.Hospital.some((h) => h.incharge_email.toLowerCase() === email && h.hospital_id !== exceptId)
            ? { found: 1 }
            : undefined;
        }

        // 5. Department queries
        if (/SELECT \* FROM Department WHERE dept_id = \? AND hospital_id = \?/i.test(norm)) {
          return this.store.Department.find((d) => d.dept_id === args[0] && d.hospital_id === args[1]);
        }
        if (/SELECT \* FROM Department WHERE dept_id = \?/i.test(norm)) {
          return this.store.Department.find((d) => d.dept_id === args[0]);
        }
        if (/SELECT 1 AS found FROM Department WHERE hospital_id = \? AND dept_name = \?/i.test(norm)) {
          const hId = String(args[0] ?? "");
          const name = String(args[1] ?? "").toLowerCase();
          return this.store.Department.some((d) => d.hospital_id === hId && d.dept_name.toLowerCase() === name)
            ? { found: 1 }
            : undefined;
        }

        // 6. Referral & Notification context queries
        if (/FROM Referral r JOIN Patient p ON p\.patient_id = r\.patient_id/i.test(norm)) {
          const r = this.store.Referral.find((x) => x.referral_id === args[0]);
          if (!r) return undefined;
          const full = this.buildFullView(r);
          if (!full) return undefined;
          return {
            referral_id: full.referral_id,
            urgency: full.urgency,
            receiving_hospital_id: full.receiving_hospital_id,
            patient_name: full.patient_name,
            referring_hospital_name: full.referring_hospital_name,
            destination_department_name: full.destination_department_name,
          };
        }
        if (/FROM Referral r JOIN Patient p ON r\.patient_id = p\.patient_id/i.test(norm) && /WHERE r\.referral_id = \?/i.test(norm)) {
          const r = this.store.Referral.find((x) => x.referral_id === args[0]);
          return r ? this.buildFullView(r) : undefined;
        }

        return undefined;
      },

      all: (...args: unknown[]): unknown[] => {
        if (/SELECT \* FROM Admin WHERE is_active = 1/i.test(norm)) {
          return this.store.Admin.filter((a) => a.is_active === 1);
        }
        if (/SELECT hospital_id, password_hash FROM Hospital WHERE hospital_id IN/i.test(norm)) {
          return this.store.Hospital.filter((h) =>
            ["HOSP-001", "HOSP-002", "HOSP-003"].includes(h.hospital_id)
          ).map((h) => ({ hospital_id: h.hospital_id, password_hash: h.password_hash }));
        }
        if (/FROM Hospital/i.test(norm) && /ORDER BY CASE WHEN role = 'NETWORK_ADMIN'/i.test(norm)) {
          let list = [...this.store.Hospital];
          if (/is_active = 1/i.test(norm)) list = list.filter((h) => h.is_active === 1);
          if (/role = 'HOSPITAL_INCHARGE'/i.test(norm)) list = list.filter((h) => h.role === "HOSPITAL_INCHARGE");
          return list
            .sort((a, b) => a.hospital_id.localeCompare(b.hospital_id))
            .map(({ password_hash: _ph, ...rest }) => rest);
        }
        if (/SELECT \* FROM Department ORDER BY dept_name/i.test(norm)) {
          return [...this.store.Department].sort((a, b) => a.dept_name.localeCompare(b.dept_name));
        }
        if (/FROM Referral r JOIN Patient p ON r\.patient_id = p\.patient_id/i.test(norm)) {
          let list = this.store.Referral;
          if (/WHERE r\.receiving_hospital_id = \?/i.test(norm)) {
            list = list.filter((r) => r.receiving_hospital_id === args[0]);
          } else if (/WHERE r\.referring_hospital_id = \?/i.test(norm)) {
            list = list.filter((r) => r.referring_hospital_id === args[0]);
          }
          return list
            .map((r) => this.buildFullView(r))
            .filter((x): x is ReferralFullView => Boolean(x))
            .sort((a, b) => b.referral_date.localeCompare(a.referral_date));
        }
        if (/SELECT \* FROM Notification WHERE receiving_hospital_id = \?/i.test(norm)) {
          return this.store.Notification.filter(
            (n) => n.receiving_hospital_id === args[0] && n.delivery_status === "DELIVERED"
          )
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .slice(0, 50);
        }
        if (/FROM AuditLog a LEFT JOIN Hospital h/i.test(norm)) {
          const hasFilter = /WHERE a\.actor_hospital_id = \?/i.test(norm);
          const hospitalFilter = hasFilter ? String(args[0] ?? "") : undefined;
          const limit = Number(hasFilter ? args[1] ?? 200 : args[0] ?? 200);
          let logs = [...this.store.AuditLog];
          if (hospitalFilter) {
            logs = logs.filter((a) => a.actor_hospital_id === hospitalFilter);
          }
          return logs
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .slice(0, limit)
            .map((a) => {
              const h = this.store.Hospital.find((x) => x.hospital_id === a.actor_hospital_id);
              return {
                ...a,
                actor_hospital_name: h?.hospital_name ?? "Network Administration",
              };
            });
        }
        return [];
      },

      run: (...args: unknown[]): void => {
        if (/INSERT INTO Admin/i.test(norm)) {
          this.store.Admin.push({
            admin_id: String(args[0]),
            admin_name: String(args[1]),
            admin_email: String(args[2]),
            password_hash: String(args[3]),
            is_active: 1,
            created_at: String(args[4]),
          });
          this.persist();
          return;
        }
        if (/UPDATE Admin SET admin_name = \?, admin_email = \?, password_hash = \? WHERE admin_id = 'ADM-001'/i.test(norm)) {
          const adm = this.store.Admin.find((a) => a.admin_id === "ADM-001");
          if (adm) {
            adm.admin_name = String(args[0]);
            adm.admin_email = String(args[1]);
            adm.password_hash = String(args[2]);
            this.persist();
          }
          return;
        }
        if (/INSERT INTO Hospital/i.test(norm)) {
          this.store.Hospital.push({
            hospital_id: String(args[0]),
            hospital_name: String(args[1]),
            hospital_location: String(args[2]),
            hospital_image: args[3] ? String(args[3]) : null,
            incharge: String(args[4]),
            incharge_email: String(args[5]),
            password_hash: String(args[6]),
            role: "HOSPITAL_INCHARGE",
            is_active: 1,
          });
          this.persist();
          return;
        }
        if (/UPDATE Hospital SET hospital_name = \?, hospital_location = \?, hospital_image = \?, incharge = \?, incharge_email = \?, is_active = \? WHERE hospital_id = \?/i.test(norm)) {
          const h = this.store.Hospital.find((x) => x.hospital_id === args[6]);
          if (h) {
            h.hospital_name = String(args[0]);
            h.hospital_location = String(args[1]);
            h.hospital_image = args[2] ? String(args[2]) : null;
            h.incharge = String(args[3]);
            h.incharge_email = String(args[4]);
            h.is_active = Number(args[5]);
            this.persist();
          }
          return;
        }
        if (/UPDATE Hospital SET password_hash = \? WHERE hospital_id = \?/i.test(norm)) {
          const h = this.store.Hospital.find((x) => x.hospital_id === args[1]);
          if (h) {
            h.password_hash = String(args[0]);
            this.persist();
          }
          return;
        }
        if (/INSERT INTO Department/i.test(norm)) {
          this.store.Department.push({
            dept_id: String(args[0]),
            dept_name: String(args[1]),
            hospital_id: String(args[2]),
          });
          this.persist();
          return;
        }
        if (/DELETE FROM Department WHERE dept_id = \?/i.test(norm)) {
          this.store.Department = this.store.Department.filter((d) => d.dept_id !== args[0]);
          this.persist();
          return;
        }
        if (/INSERT INTO Patient/i.test(norm)) {
          this.store.Patient.push({
            patient_id: String(args[0]),
            patient_name: String(args[1]),
            age: Number(args[2]),
            gender: String(args[3]),
            contact_number: String(args[4]),
            national_id_or_mrn: args[5] ? String(args[5]) : null,
          });
          this.persist();
          return;
        }
        if (/INSERT INTO Referral/i.test(norm)) {
          const hasSeedCols = args.length >= 20;
          this.store.Referral.push({
            referral_id: String(args[0]),
            patient_id: String(args[1]),
            referring_hospital_id: String(args[2]),
            receiving_hospital_id: String(args[3]),
            destination_department_id: String(args[4]),
            referral_date: String(args[5]),
            urgency: args[6] as ReferralRecord["urgency"],
            presenting_condition: String(args[7]),
            referral_reason: String(args[8]),
            clinical_details: String(args[9]),
            investigations_done: String(args[10]),
            medications_given: String(args[11]),
            procedures_performed: String(args[12]),
            clinical_notes: String(args[13]),
            submitted_by_incharge: String(args[14]),
            notification_delivered: hasSeedCols ? Number(args[15] ?? 0) : 0,
            status: hasSeedCols ? ((args[16] as ReferralRecord["status"]) ?? "PENDING") : "PENDING",
            response_note: hasSeedCols && args[17] ? String(args[17]) : null,
            responded_by: hasSeedCols && args[18] ? String(args[18]) : null,
            responded_at: hasSeedCols && args[19] ? String(args[19]) : null,
            escalation_exception_reason: hasSeedCols && args[20] ? String(args[20]) : null,
            escalation_recorded_by: hasSeedCols && args[21] ? String(args[21]) : null,
            escalation_recorded_at: hasSeedCols && args[22] ? String(args[22]) : null,
          });
          this.persist();
          return;
        }
        if (/UPDATE Referral SET status = \?, response_note = \?, responded_by = \?, responded_at = \? WHERE referral_id = \? AND status = 'PENDING'/i.test(norm)) {
          const r = this.store.Referral.find((x) => x.referral_id === args[4] && x.status === "PENDING");
          if (r) {
            r.status = args[0] as ReferralRecord["status"];
            r.response_note = args[1] ? String(args[1]) : null;
            r.responded_by = args[2] ? String(args[2]) : null;
            r.responded_at = args[3] ? String(args[3]) : null;
            this.persist();
          }
          return;
        }
        if (/UPDATE Referral SET notification_delivered = 1 WHERE referral_id = \?/i.test(norm)) {
          const r = this.store.Referral.find((x) => x.referral_id === args[0]);
          if (r) {
            r.notification_delivered = 1;
            this.persist();
          }
          return;
        }
        if (/UPDATE Referral SET escalation_exception_reason = \?/i.test(norm)) {
          const r = this.store.Referral.find((x) => x.referral_id === args[3] && !x.escalation_exception_reason);
          if (r) {
            r.escalation_exception_reason = String(args[0]);
            r.escalation_recorded_by = String(args[1]);
            r.escalation_recorded_at = String(args[2]);
            this.persist();
          }
          return;
        }
        if (/DELETE FROM Notification WHERE referral_id = \?/i.test(norm)) {
          this.store.Notification = this.store.Notification.filter((n) => n.referral_id !== args[0]);
          this.persist();
          return;
        }
        if (/INSERT INTO Notification/i.test(norm)) {
          if (args.length === 5) {
            // dispatchReferralNotification: (id, referralId, receivingHospitalId, message, now)
            this.store.Notification.push({
              notification_id: String(args[0]),
              referral_id: String(args[1]),
              receiving_hospital_id: String(args[2]),
              message: String(args[3]),
              is_read: 0,
              delivery_status: "DELIVERED",
              created_at: String(args[4]),
            });
          } else {
            // seedDatabase: (id, referralId, receivingHospitalId, message, isRead, status, createdAt)
            this.store.Notification.push({
              notification_id: String(args[0]),
              referral_id: String(args[1]),
              receiving_hospital_id: String(args[2]),
              message: String(args[3]),
              is_read: Number(args[4] ?? 0),
              delivery_status: (args[5] as "DELIVERED" | "FAILED") ?? "DELIVERED",
              created_at: String(args[6]),
            });
          }
          this.persist();
          return;
        }
        if (/UPDATE Notification SET is_read = 1 WHERE referral_id = \? AND receiving_hospital_id = \?/i.test(norm)) {
          for (const n of this.store.Notification) {
            if (n.referral_id === args[0] && n.receiving_hospital_id === args[1]) n.is_read = 1;
          }
          this.persist();
          return;
        }
        if (/UPDATE Notification SET is_read = 1 WHERE receiving_hospital_id = \?/i.test(norm)) {
          for (const n of this.store.Notification) {
            if (n.receiving_hospital_id === args[0]) n.is_read = 1;
          }
          this.persist();
          return;
        }
        if (/INSERT INTO AuditLog/i.test(norm)) {
          this.store.AuditLog.push({
            audit_id: String(args[0]),
            action: String(args[1]),
            actor_hospital_id: String(args[2]),
            actor_incharge: String(args[3]),
            target_id: String(args[4]),
            details: String(args[5]),
            created_at: String(args[6]),
          });
          this.persist();
          return;
        }
      },
    };
  }
}

import { getDb, generateUniqueId, AuditLogRecord } from "./db";

export type AuditAction =
  | "USER_SIGN_IN"
  | "USER_SIGN_IN_FAILED"
  | "USER_SIGN_OUT"
  | "REFERRAL_CREATED"
  | "REFERRAL_VIEWED"
  | "REFERRAL_ACCEPTED"
  | "REFERRAL_REJECTED"
  | "UNAUTHORIZED_ACCESS_BLOCKED"
  | "NOTIFICATION_DELIVERED"
  | "NOTIFICATION_FAILED"
  | "NOTIFICATION_RETRIED"
  | "ESCALATION_EXCEPTION_RECORDED"
  | "ADMIN_HOSPITAL_CREATED"
  | "ADMIN_HOSPITAL_UPDATED"
  | "ADMIN_DEPARTMENT_CREATED"
  | "ADMIN_DEPARTMENT_DELETED";

/** H-FR-14 / H-NFR-06: append-only audit record with timestamp and user identity. */
export function recordAudit(params: {
  action: AuditAction;
  actorHospitalId: string;
  actorIncharge: string;
  targetId: string;
  details: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO AuditLog (audit_id, action, actor_hospital_id, actor_incharge, target_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateUniqueId(db, "AuditLog", "AUD", 6),
    params.action,
    params.actorHospitalId,
    params.actorIncharge,
    params.targetId,
    params.details,
    new Date().toISOString()
  );
}

export function getAuditLogs(limit = 200, hospitalFilter?: string): AuditLogRecord[] {
  const db = getDb();
  const base = `
    SELECT a.*, COALESCE(h.hospital_name, 'Network Administration') AS actor_hospital_name
    FROM AuditLog a
    LEFT JOIN Hospital h ON a.actor_hospital_id = h.hospital_id
  `;
  if (hospitalFilter) {
    return db
      .prepare(`${base} WHERE a.actor_hospital_id = ? ORDER BY a.created_at DESC LIMIT ?`)
      .all(hospitalFilter, limit) as unknown as AuditLogRecord[];
  }
  return db.prepare(`${base} ORDER BY a.created_at DESC LIMIT ?`).all(limit) as unknown as AuditLogRecord[];
}

import { getDb, generateUniqueId, NotificationRecord } from "./db";
import { recordAudit } from "./audit";

/* ------------------------------------------------------------------ */
/* Outage simulation (System Admin only) — demonstrates H-NFR-04/07    */
/* ------------------------------------------------------------------ */

export function isNotificationOutageSimulated(): boolean {
  const row = getDb()
    .prepare("SELECT config_value FROM SystemConfig WHERE config_key = 'simulate_notification_outage'")
    .get() as unknown as { config_value: string } | undefined;
  return row?.config_value === "true";
}

export function setNotificationOutageSimulated(simulate: boolean, actorHospitalId: string, actorIncharge: string): boolean {
  getDb()
    .prepare("INSERT OR REPLACE INTO SystemConfig (config_key, config_value) VALUES ('simulate_notification_outage', ?)")
    .run(simulate ? "true" : "false");

  recordAudit({
    action: "SYSTEM_CONFIG_UPDATED",
    actorHospitalId,
    actorIncharge,
    targetId: "simulate_notification_outage",
    details: `Notification service outage simulation ${simulate ? "ENABLED" : "DISABLED"}.`,
  });
  return simulate;
}

/* ------------------------------------------------------------------ */
/* Delivery                                                            */
/* ------------------------------------------------------------------ */

export interface DispatchResult {
  delivered: boolean;
  errorMessage?: string;
}

interface ReferralNotificationContext {
  referral_id: string;
  urgency: string;
  patient_name: string;
  referring_hospital_name: string;
  receiving_hospital_id: string;
  destination_department_name: string;
}

function loadContext(referralId: string): ReferralNotificationContext | undefined {
  return getDb()
    .prepare(`
      SELECT r.referral_id, r.urgency, r.receiving_hospital_id, p.patient_name,
             h.hospital_name AS referring_hospital_name, d.dept_name AS destination_department_name
      FROM Referral r
      JOIN Patient p ON p.patient_id = r.patient_id
      JOIN Hospital h ON h.hospital_id = r.referring_hospital_id
      JOIN Department d ON d.dept_id = r.destination_department_id
      WHERE r.referral_id = ?
    `)
    .get(referralId) as unknown as ReferralNotificationContext | undefined;
}

/**
 * H-FR-10, H-NFR-04, H-NFR-07: notify the designated receiving hospital.
 * When the notification service is unavailable, a FAILED record is stored and the failure
 * is reported to the caller — the system never claims delivery that did not happen.
 */
export function dispatchReferralNotification(referralId: string, actorHospitalId: string, actorIncharge: string): DispatchResult {
  const db = getDb();
  const ctx = loadContext(referralId);
  if (!ctx) return { delivered: false, errorMessage: "Referral not found." };

  const delivered = !isNotificationOutageSimulated();
  const message = `${ctx.urgency} referral ${ctx.referral_id} from ${ctx.referring_hospital_name} for ${ctx.patient_name} → ${ctx.destination_department_name}.`;
  const now = new Date().toISOString();

  // Replace any earlier failed attempt so each referral has exactly one notification record.
  db.prepare("DELETE FROM Notification WHERE referral_id = ?").run(referralId);
  db.prepare(`
    INSERT INTO Notification (notification_id, referral_id, receiving_hospital_id, message, is_read, delivery_status, created_at)
    VALUES (?, ?, ?, ?, 0, ?, ?)
  `).run(generateUniqueId(db, "Notification", "NOTIF", 5), referralId, ctx.receiving_hospital_id, message, delivered ? "DELIVERED" : "FAILED", now);
  db.prepare("UPDATE Referral SET notification_delivered = ? WHERE referral_id = ?").run(delivered ? 1 : 0, referralId);

  recordAudit({
    action: delivered ? "NOTIFICATION_DELIVERED" : "NOTIFICATION_FAILED",
    actorHospitalId,
    actorIncharge,
    targetId: referralId,
    details: delivered
      ? `Notification delivered to designated receiving hospital ${ctx.receiving_hospital_id}.`
      : `Notification service unavailable; delivery to ${ctx.receiving_hospital_id} failed. Referral remains saved.`,
  });

  if (delivered) return { delivered: true };
  return {
    delivered: false,
    errorMessage:
      "The notification service is currently unavailable. The referral has been saved, but the receiving hospital has NOT been notified. Retry the notification, and contact the receiving hospital directly if the patient is already in transit.",
  };
}

export function retryNotification(referralId: string, actorHospitalId: string, actorIncharge: string): DispatchResult {
  const result = dispatchReferralNotification(referralId, actorHospitalId, actorIncharge);
  if (result.delivered) {
    recordAudit({
      action: "NOTIFICATION_RETRIED",
      actorHospitalId,
      actorIncharge,
      targetId: referralId,
      details: "Notification successfully delivered on retry.",
    });
  }
  return result;
}

export function getHospitalNotifications(hospitalId: string): NotificationRecord[] {
  return getDb()
    .prepare(`
      SELECT * FROM Notification
      WHERE receiving_hospital_id = ? AND delivery_status = 'DELIVERED'
      ORDER BY created_at DESC
      LIMIT 50
    `)
    .all(hospitalId) as unknown as NotificationRecord[];
}

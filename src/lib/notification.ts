import { getDb, generateUniqueId, NotificationRecord } from "./db";
import { recordAudit } from "./audit";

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

export function dispatchReferralNotification(referralId: string, actorHospitalId: string, actorIncharge: string): DispatchResult {
  const db = getDb();
  const ctx = loadContext(referralId);
  if (!ctx) return { delivered: false, errorMessage: "Referral not found." };

  const message = `${ctx.urgency} referral ${ctx.referral_id} from ${ctx.referring_hospital_name} for ${ctx.patient_name} → ${ctx.destination_department_name}.`;
  const now = new Date().toISOString();

  db.prepare("DELETE FROM Notification WHERE referral_id = ?").run(referralId);
  db.prepare(`
    INSERT INTO Notification (notification_id, referral_id, receiving_hospital_id, message, is_read, delivery_status, created_at)
    VALUES (?, ?, ?, ?, 0, 'DELIVERED', ?)
  `).run(generateUniqueId(db, "Notification", "NOTIF", 5), referralId, ctx.receiving_hospital_id, message, now);
  db.prepare("UPDATE Referral SET notification_delivered = 1 WHERE referral_id = ?").run(referralId);

  recordAudit({
    action: "NOTIFICATION_DELIVERED",
    actorHospitalId,
    actorIncharge,
    targetId: referralId,
    details: `Notification delivered to designated receiving hospital ${ctx.receiving_hospital_id}.`,
  });

  return { delivered: true };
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

export function notifyReferralDecision(params: {
  referralId: string;
  referringHospitalId: string;
  receivingHospitalName: string;
  patientName: string;
  status: "ACCEPTED" | "REJECTED";
  responseNote: string | null;
}): void {
  const db = getDb();
  const verb = params.status === "ACCEPTED" ? "ACCEPTED" : "REJECTED";
  const reasonPart = params.responseNote ? ` — ${params.responseNote}` : "";
  const message = `${verb}: ${params.receivingHospitalName} ${params.status.toLowerCase()} referral ${params.referralId} for ${params.patientName}${reasonPart}.`;
  db.prepare(`
    INSERT INTO Notification (notification_id, referral_id, receiving_hospital_id, message, is_read, delivery_status, created_at)
    VALUES (?, ?, ?, ?, 0, 'DELIVERED', ?)
  `).run(
    generateUniqueId(db, "Notification", "NOTIF", 5),
    params.referralId,
    params.referringHospitalId,
    message,
    new Date().toISOString()
  );
}

import { getDb, ReferralFullView, ReferralRegisterEntry, PublicHospital, DepartmentRecord } from "./db";

const FULL_VIEW_SQL = `
  SELECT
    r.*,
    p.patient_name,
    p.age AS patient_age,
    p.gender AS patient_gender,
    p.contact_number AS patient_contact,
    p.national_id_or_mrn AS patient_mrn,
    h_ref.hospital_name AS referring_hospital_name,
    h_ref.hospital_location AS referring_hospital_location,
    h_ref.incharge AS referring_incharge,
    h_rec.hospital_name AS receiving_hospital_name,
    h_rec.hospital_location AS receiving_hospital_location,
    h_rec.incharge AS receiving_incharge,
    d.dept_name AS destination_department_name
  FROM Referral r
  JOIN Patient p ON r.patient_id = p.patient_id
  JOIN Hospital h_ref ON r.referring_hospital_id = h_ref.hospital_id
  JOIN Hospital h_rec ON r.receiving_hospital_id = h_rec.hospital_id
  JOIN Department d ON r.destination_department_id = d.dept_id
`;

export function getReferralById(referralId: string): ReferralFullView | undefined {
  return getDb().prepare(`${FULL_VIEW_SQL} WHERE r.referral_id = ?`).get(referralId) as unknown as ReferralFullView | undefined;
}

export function getIncomingReferrals(hospitalId: string): ReferralFullView[] {
  return getDb()
    .prepare(`${FULL_VIEW_SQL} WHERE r.receiving_hospital_id = ? ORDER BY r.referral_date DESC`)
    .all(hospitalId) as unknown as ReferralFullView[];
}

export function getOutgoingReferrals(hospitalId: string): ReferralFullView[] {
  return getDb()
    .prepare(`${FULL_VIEW_SQL} WHERE r.referring_hospital_id = ? ORDER BY r.referral_date DESC`)
    .all(hospitalId) as unknown as ReferralFullView[];
}

/** Network & Audit Admin oversight: referral metadata only — no patient identity or clinical content. */
export function getReferralRegister(): ReferralRegisterEntry[] {
  return getDb()
    .prepare(`
      SELECT r.referral_id, r.referral_date, r.urgency,
             r.referring_hospital_id, h_ref.hospital_name AS referring_hospital_name,
             r.receiving_hospital_id, h_rec.hospital_name AS receiving_hospital_name,
             d.dept_name AS destination_department_name,
             r.notification_delivered,
             CASE WHEN r.escalation_exception_reason IS NULL THEN 0 ELSE 1 END AS has_escalation
      FROM Referral r
      JOIN Hospital h_ref ON r.referring_hospital_id = h_ref.hospital_id
      JOIN Hospital h_rec ON r.receiving_hospital_id = h_rec.hospital_id
      JOIN Department d ON r.destination_department_id = d.dept_id
      ORDER BY r.referral_date DESC
    `)
    .all() as unknown as ReferralRegisterEntry[];
}

export interface HospitalWithDepartments extends PublicHospital {
  departments: DepartmentRecord[];
}

export function getHospitalsWithDepartments(options: { activeOnly?: boolean; inchargeOnly?: boolean } = {}): HospitalWithDepartments[] {
  const db = getDb();
  const where: string[] = [];
  if (options.activeOnly) where.push("is_active = 1");
  if (options.inchargeOnly) where.push("role = 'HOSPITAL_INCHARGE'");

  const hospitals = db
    .prepare(`
      SELECT hospital_id, hospital_name, hospital_location, incharge, incharge_email, role, is_active
      FROM Hospital
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY CASE WHEN role = 'NETWORK_ADMIN' THEN 1 ELSE 0 END, hospital_id
    `)
    .all() as unknown as PublicHospital[];

  const departments = db.prepare("SELECT * FROM Department ORDER BY dept_name").all() as unknown as DepartmentRecord[];

  return hospitals.map((h) => ({
    ...h,
    departments: departments.filter((d) => d.hospital_id === h.hospital_id),
  }));
}

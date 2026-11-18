import { NextRequest, NextResponse } from "next/server";
import { getDb, generateReferralId, generateUniqueId, withTransaction, HospitalRecord, DepartmentRecord } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { validateReferralInput } from "@/lib/validation";
import { recordAudit } from "@/lib/audit";
import { dispatchReferralNotification } from "@/lib/notification";
import {
  getIncomingReferrals,
  getOutgoingReferrals,
  getAllReferrals,
  getHospitalsWithDepartments,
} from "@/lib/referrals";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  if (user.role === "NETWORK_ADMIN") {
    return NextResponse.json({ role: user.role, allReferrals: getAllReferrals() });
  }

  return NextResponse.json({
    role: user.role,
    incomingReferrals: getIncomingReferrals(user.hospital_id),
    outgoingReferrals: getOutgoingReferrals(user.hospital_id),
    receivingOptions: getHospitalsWithDepartments({ activeOnly: true, inchargeOnly: true }).filter(
      (h) => h.hospital_id !== user.hospital_id
    ),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "HOSPITAL_INCHARGE") {
    return NextResponse.json({ error: "Only a Hospital In-Charge can submit referrals." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const validation = validateReferralInput(body, user.hospital_id);
  if (!validation.valid) {
    return NextResponse.json(
      { error: "Please correct the highlighted fields.", issues: validation.issues },
      { status: 400 }
    );
  }
  const data = validation.data;
  const db = getDb();

  const receiving = db
    .prepare("SELECT * FROM Hospital WHERE hospital_id = ? AND is_active = 1 AND role = 'HOSPITAL_INCHARGE'")
    .get(data.receiving_hospital_id) as unknown as HospitalRecord | undefined;
  if (!receiving) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted fields.",
        issues: [{ field: "receiving_hospital_id", message: "The selected hospital is not an active receiving hospital." }],
      },
      { status: 400 }
    );
  }

  const department = db
    .prepare("SELECT * FROM Department WHERE dept_id = ? AND hospital_id = ?")
    .get(data.destination_department_id, data.receiving_hospital_id) as unknown as DepartmentRecord | undefined;
  if (!department) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted fields.",
        issues: [{ field: "destination_department_id", message: "The selected department does not belong to the receiving hospital." }],
      },
      { status: 400 }
    );
  }

  let referralId: string;
  let referralDate: string;
  try {
    // Patient, referral and audit record are committed atomically (H-NFR-03).
    ({ referralId, referralDate } = withTransaction(db, () => {
      const now = new Date();
      const id = generateReferralId(db, now);
      // Patient IDs are always generated server-side so one hospital can never overwrite another's record.
      const patientId = generateUniqueId(db, "Patient", "PAT", 4);

      db.prepare(
        "INSERT INTO Patient (patient_id, patient_name, age, gender, contact_number, national_id_or_mrn) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(patientId, data.patient_name, data.age, data.gender, data.contact_number, data.national_id_or_mrn || null);

      db.prepare(`
        INSERT INTO Referral (
          referral_id, patient_id, referring_hospital_id, receiving_hospital_id,
          destination_department_id, referral_date, urgency, presenting_condition,
          referral_reason, clinical_details, investigations_done, medications_given,
          procedures_performed, clinical_notes, submitted_by_incharge, notification_delivered, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING')
      `).run(
        id, patientId, user.hospital_id, receiving.hospital_id, department.dept_id, now.toISOString(),
        data.urgency, data.presenting_condition, data.referral_reason, data.clinical_details,
        data.investigations_done, data.medications_given, data.procedures_performed, data.clinical_notes,
        user.incharge
      );

      recordAudit({
        action: "REFERRAL_CREATED",
        actorHospitalId: user.hospital_id,
        actorIncharge: user.incharge,
        targetId: id,
        details: `Submitted ${data.urgency} referral ${id} (patient ${patientId}) to ${receiving.hospital_name} — ${department.dept_name}.`,
      });

      return { referralId: id, referralDate: now.toISOString() };
    }));
  } catch (err) {
    console.error("Referral submission failed:", err);
    return NextResponse.json(
      { error: "The referral could not be saved. Nothing was sent to the receiving hospital. Please try again." },
      { status: 500 }
    );
  }

  // Notification happens after the referral is durably saved; its outcome is reported honestly (H-NFR-04).
  let notification;
  try {
    notification = dispatchReferralNotification(referralId, user.hospital_id, user.incharge);
  } catch (err) {
    console.error("Notification dispatch error:", err);
    notification = {
      delivered: false,
      errorMessage: "The referral was saved, but the notification service returned an error. The receiving hospital has NOT been notified — please retry.",
    };
  }

  return NextResponse.json(
    {
      success: true,
      referralId,
      referralDate,
      receivingHospitalName: receiving.hospital_name,
      destinationDepartmentName: department.dept_name,
      notification,
    },
    { status: 201 }
  );
}

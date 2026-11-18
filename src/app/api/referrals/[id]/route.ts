import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";
import { notifyReferralDecision, retryNotification } from "@/lib/notification";
import { getReferralById } from "@/lib/referrals";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id } = await params;
  const referral = getReferralById(id);

  const isAdmin = user.role === "NETWORK_ADMIN";
  const isParty =
    !!referral &&
    (isAdmin || referral.receiving_hospital_id === user.hospital_id || referral.referring_hospital_id === user.hospital_id);

  // Only the referring hospital, designated receiving hospital, and Network Admin may read a referral.
  if (!referral || !isParty) {
    recordAudit({
      action: "UNAUTHORIZED_ACCESS_BLOCKED",
      actorHospitalId: user.hospital_id,
      actorIncharge: user.incharge,
      targetId: id.slice(0, 64),
      details: referral
        ? `Blocked access by ${user.hospital_name} to referral ${id} (not the referring or designated receiving hospital).`
        : `Access attempted to non-existent referral ${id.slice(0, 64)}.`,
    });
    return NextResponse.json(
      {
        error: "You do not have permission to view this referral.",
      },
      { status: 403 }
    );
  }

  const viewerIsReceiving = referral.receiving_hospital_id === user.hospital_id;
  const viewerIsReferring = referral.referring_hospital_id === user.hospital_id;

  if (viewerIsReceiving || viewerIsReferring) {
    getDb()
      .prepare("UPDATE Notification SET is_read = 1 WHERE referral_id = ? AND receiving_hospital_id = ?")
      .run(id, user.hospital_id);
  }

  if (viewerIsReceiving) {
    recordAudit({
      action: "REFERRAL_VIEWED",
      actorHospitalId: user.hospital_id,
      actorIncharge: user.incharge,
      targetId: id,
      details: "Designated receiving hospital opened the referral and treatment summary.",
    });
  }

  return NextResponse.json({
    referral,
    viewer: isAdmin ? "ADMIN" : viewerIsReceiving ? "RECEIVING" : "REFERRING",
  });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id } = await params;
  let body: { action?: string; escalation_reason?: unknown; response_note?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const referral = getReferralById(id);
  if (!referral) return NextResponse.json({ error: "Referral not found." }, { status: 404 });

  if (body.action === "RETRY_NOTIFICATION") {
    if (user.hospital_id !== referral.referring_hospital_id) {
      return NextResponse.json({ error: "Only the referring hospital can retry the notification." }, { status: 403 });
    }
    if (referral.notification_delivered) {
      return NextResponse.json({ notification: { delivered: true } });
    }
    const result = retryNotification(id, user.hospital_id, user.incharge);
    return NextResponse.json({ notification: result }, { status: result.delivered ? 200 : 503 });
  }

  if (body.action === "ACCEPT_REFERRAL" || body.action === "REJECT_REFERRAL") {
    if (user.hospital_id !== referral.receiving_hospital_id) {
      return NextResponse.json(
        { error: "Only the designated receiving hospital can accept or reject this referral." },
        { status: 403 }
      );
    }
    if (referral.status !== "PENDING") {
      return NextResponse.json(
        { error: `This referral has already been ${referral.status.toLowerCase()}.` },
        { status: 409 }
      );
    }

    const nextStatus = body.action === "ACCEPT_REFERRAL" ? "ACCEPTED" : "REJECTED";
    const note = typeof body.response_note === "string" ? body.response_note.trim().slice(0, 1000) : "";

    if (nextStatus === "REJECTED" && note.length < 5) {
      return NextResponse.json(
        { error: "Provide a brief clinical reason (at least 5 characters) when rejecting a referral." },
        { status: 400 }
      );
    }

    const finalNote =
      note || (nextStatus === "ACCEPTED" ? `Accepted for admission by ${user.hospital_name}.` : null);
    const respondedAt = new Date().toISOString();
    const db = getDb();

    withTransaction(db, () => {
      db.prepare(
        "UPDATE Referral SET status = ?, response_note = ?, responded_by = ?, responded_at = ? WHERE referral_id = ? AND status = 'PENDING'"
      ).run(nextStatus, finalNote, user.incharge, respondedAt, id);

      db.prepare("UPDATE Notification SET is_read = 1 WHERE referral_id = ? AND receiving_hospital_id = ?").run(
        id,
        user.hospital_id
      );

      notifyReferralDecision({
        referralId: id,
        referringHospitalId: referral.referring_hospital_id,
        receivingHospitalName: user.hospital_name,
        patientName: referral.patient_name,
        status: nextStatus,
        responseNote: finalNote,
      });

      recordAudit({
        action: nextStatus === "ACCEPTED" ? "REFERRAL_ACCEPTED" : "REFERRAL_REJECTED",
        actorHospitalId: user.hospital_id,
        actorIncharge: user.incharge,
        targetId: id,
        details: `${nextStatus === "ACCEPTED" ? "Accepted" : "Rejected"} referral ${id} from ${referral.referring_hospital_name}${finalNote ? `: ${finalNote}` : "."}`,
      });
    });

    return NextResponse.json({
      success: true,
      status: nextStatus,
      response_note: finalNote,
      responded_by: user.incharge,
      responded_at: respondedAt,
    });
  }

  if (body.action === "RECORD_ESCALATION") {
    // Section 3.1: clinically necessary exceptions are documented by the designated receiving hospital.
    if (user.hospital_id !== referral.receiving_hospital_id) {
      return NextResponse.json(
        { error: "Only the designated receiving hospital can record an escalation exception." },
        { status: 403 }
      );
    }
    if (referral.escalation_exception_reason) {
      return NextResponse.json(
        { error: "An escalation exception has already been recorded for this referral." },
        { status: 409 }
      );
    }
    const reason = typeof body.escalation_reason === "string" ? body.escalation_reason.trim() : "";
    if (reason.length < 20 || reason.length > 2000) {
      return NextResponse.json(
        { error: "Document the clinical justification in 20–2000 characters." },
        { status: 400 }
      );
    }

    const recordedAt = new Date().toISOString();
    getDb()
      .prepare(
        "UPDATE Referral SET escalation_exception_reason = ?, escalation_recorded_by = ?, escalation_recorded_at = ? WHERE referral_id = ? AND escalation_exception_reason IS NULL"
      )
      .run(reason, user.incharge, recordedAt, id);

    recordAudit({
      action: "ESCALATION_EXCEPTION_RECORDED",
      actorHospitalId: user.hospital_id,
      actorIncharge: user.incharge,
      targetId: id,
      details: `Escalation exception recorded: "${reason}"`,
    });

    return NextResponse.json({
      success: true,
      escalation_exception_reason: reason,
      escalation_recorded_by: user.incharge,
      escalation_recorded_at: recordedAt,
    });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

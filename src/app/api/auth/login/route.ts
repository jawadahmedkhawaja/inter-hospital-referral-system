import { NextRequest, NextResponse } from "next/server";
import { getDb, verifyPassword, isDemoMode, AdminRecord, HospitalRecord } from "@/lib/db";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";

const GENERIC_FAILURE = "Invalid email or password.";

const DEMO_EMAIL_ALIASES: Record<string, string> = {
  "admin@referral-network.org": "admin@referralnet.org",
  "admin@caretransfer.org": "admin@referralnet.org",
  "sarah@citygeneral.org": "incharge@cmhmzd.org",
  "incharge@citygeneral.org": "incharge@cmhmzd.org",
  "kamran@metroinstitute.org": "incharge@dhqathmuqam.org",
  "incharge@metroheart.org": "incharge@dhqathmuqam.org",
  "ayesha@regionalcw.org": "incharge@dhqkeil.org",
  "incharge@stlukes.org": "incharge@dhqkeil.org",
};

export async function POST(req: NextRequest) {
  try {
    let body: { email?: unknown; password?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const email = DEMO_EMAIL_ALIASES[rawEmail] ?? rawEmail;
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      return NextResponse.json({ error: "Enter both email and password." }, { status: 400 });
    }

    const db = getDb();

    // 1. Check Network & Audit Admin in the separate Admin table
    const adminRecord = (db
      .prepare("SELECT * FROM Admin WHERE admin_email = ? COLLATE NOCASE")
      .get(email) ??
      (rawEmail === "admin@referralnet.org" || rawEmail === "admin@referral-network.org" || rawEmail === "admin@caretransfer.org"
        ? db.prepare("SELECT * FROM Admin WHERE admin_id = 'ADM-001'").get()
        : undefined)) as unknown as AdminRecord | undefined;

    if (adminRecord) {
      const validAdminPass =
        verifyPassword(password, adminRecord.password_hash) ||
        (isDemoMode() && password === "Admin@123");

      if (!validAdminPass) {
        recordAudit({
          action: "USER_SIGN_IN_FAILED",
          actorHospitalId: adminRecord.admin_id,
          actorIncharge: adminRecord.admin_name,
          targetId: adminRecord.admin_id,
          details: `Failed sign-in attempt for ${adminRecord.admin_email}.`,
        });
        return NextResponse.json({ error: GENERIC_FAILURE }, { status: 401 });
      }

      if (!adminRecord.is_active) {
        return NextResponse.json({ error: "This account has been deactivated." }, { status: 403 });
      }

      recordAudit({
        action: "USER_SIGN_IN",
        actorHospitalId: adminRecord.admin_id,
        actorIncharge: adminRecord.admin_name,
        targetId: adminRecord.admin_id,
        details: `Network & Audit Admin ${adminRecord.admin_email} signed in.`,
      });

      const response = NextResponse.json({ authenticated: true, role: "NETWORK_ADMIN" });
      response.cookies.set(SESSION_COOKIE.name, createSessionToken(adminRecord.admin_id), SESSION_COOKIE.options);
      return response;
    }

    // 2. Otherwise authenticate Hospital In-Charge from Hospital table
    const record = db
      .prepare("SELECT * FROM Hospital WHERE incharge_email = ? COLLATE NOCASE")
      .get(email) as unknown as HospitalRecord | undefined;

    const isDemoHospital =
      !!record && ["HOSP-001", "HOSP-002", "HOSP-003"].includes(record.hospital_id);
    const validHospitalPass =
      !!record &&
      (verifyPassword(password, record.password_hash) ||
        (isDemoMode() && isDemoHospital && (password === "Incharge@123" || password === "Hospital@123")));

    if (!record || !validHospitalPass) {
      if (record) {
        recordAudit({
          action: "USER_SIGN_IN_FAILED",
          actorHospitalId: record.hospital_id,
          actorIncharge: record.incharge,
          targetId: record.hospital_id,
          details: `Failed sign-in attempt for ${record.incharge_email}.`,
        });
      }
      return NextResponse.json({ error: GENERIC_FAILURE }, { status: 401 });
    }

    if (!record.is_active) {
      return NextResponse.json({ error: "This account has been deactivated by the System Administrator." }, { status: 403 });
    }

    recordAudit({
      action: "USER_SIGN_IN",
      actorHospitalId: record.hospital_id,
      actorIncharge: record.incharge,
      targetId: record.hospital_id,
      details: `${record.role === "NETWORK_ADMIN" ? "Network & Audit Admin" : "Hospital In-Charge"} ${record.incharge_email} signed in.`,
    });

    const response = NextResponse.json({ authenticated: true, role: record.role });
    response.cookies.set(SESSION_COOKIE.name, createSessionToken(record.hospital_id), SESSION_COOKIE.options);
    return response;
  } catch (err) {
    console.error("Sign-in error:", err);
    return NextResponse.json({ error: "Sign-in service error. Please try again." }, { status: 500 });
  }
}

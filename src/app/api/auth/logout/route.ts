import { NextResponse } from "next/server";
import { getSessionUser, SESSION_COOKIE } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    recordAudit({
      action: "USER_SIGN_OUT",
      actorHospitalId: user.hospital_id,
      actorIncharge: user.incharge,
      targetId: user.hospital_id,
      details: `${user.incharge_email} signed out.`,
    });
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE.name, "", { ...SESSION_COOKIE.options, maxAge: 0 });
  return response;
}

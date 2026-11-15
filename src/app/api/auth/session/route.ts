import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, isDemoMode, getAdminConfig, getDemoHospitalPassword, AdminRecord } from "@/lib/db";
import { getHospitalsWithDepartments } from "@/lib/referrals";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    const demoMode = isDemoMode();
    const adminCfg = getAdminConfig();
    const hospPass = getDemoHospitalPassword();
    const admins = demoMode
      ? (getDb().prepare("SELECT * FROM Admin WHERE is_active = 1").all() as unknown as AdminRecord[])
      : [];

    const demoAccounts = demoMode
      ? [
          ...getHospitalsWithDepartments({ activeOnly: true }).map((h) => ({
            hospital_id: h.hospital_id,
            hospital_name: h.hospital_name,
            incharge: h.incharge,
            incharge_email: h.incharge_email,
            role: h.role,
            default_password: hospPass,
            departments: h.departments.map((d) => d.dept_name),
          })),
          ...admins.map((a) => ({
            hospital_id: a.admin_id,
            hospital_name: "Network & Audit Administration",
            incharge: a.admin_name,
            incharge_email: a.admin_email,
            role: "NETWORK_ADMIN" as const,
            default_password: adminCfg.password,
            departments: [],
          })),
        ]
      : [];

    return NextResponse.json({
      authenticated: !!user,
      user,
      demoMode,
      demoAccounts,
    });
  } catch {
    return NextResponse.json({
      authenticated: false,
      user: null,
      demoMode: true,
      demoAccounts: [],
    });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getDb, hashPassword, generateUniqueId, withTransaction, HospitalRecord } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getAuditLogs, recordAudit } from "@/lib/audit";
import { getHospitalsWithDepartments } from "@/lib/referrals";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: unknown, max = 250): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return bad("Authentication required.", 401);

  const isAdmin = user.role === "NETWORK_ADMIN";
  const allHospitals = getHospitalsWithDepartments(isAdmin ? {} : { activeOnly: true, inchargeOnly: true });
  return NextResponse.json({
    role: user.role,
    hospitals: isAdmin ? allHospitals : allHospitals.filter((h) => h.hospital_id === user.hospital_id),
    auditLogs: isAdmin ? getAuditLogs(300) : getAuditLogs(150, user.hospital_id),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return bad("Authentication required.", 401);
  const isAdmin = user.role === "NETWORK_ADMIN";

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Invalid request body.");
  }

  const db = getDb();
  const emailTaken = (email: string, exceptId?: string) =>
    !!db
      .prepare("SELECT 1 AS found FROM Hospital WHERE incharge_email = ? COLLATE NOCASE AND hospital_id <> ?")
      .get(email, exceptId ?? "");

  try {
    switch (body.action) {
      case "CREATE_HOSPITAL": {
        if (!isAdmin) return bad("Only the Network Admin can create hospitals.", 403);
        const hospital_name = text(body.hospital_name);
        const hospital_location = text(body.hospital_location);
        const hospital_image = text(body.hospital_image, 500) || null;
        const incharge = text(body.incharge);
        const incharge_email = text(body.incharge_email).toLowerCase();
        const password = typeof body.password === "string" ? body.password : "";
        const departments = Array.isArray(body.departments)
          ? body.departments.map((d) => text(d, 120)).filter(Boolean)
          : [];

        if (!hospital_name || !hospital_location || !incharge || !incharge_email) {
          return bad("Hospital name, location, In-Charge name and In-Charge email are required.");
        }
        if (!EMAIL_RE.test(incharge_email)) return bad("Enter a valid In-Charge email address.");
        if (password.length < 8) return bad("The initial password must be at least 8 characters.");
        if (departments.length === 0) return bad("Add at least one department.");
        if (emailTaken(incharge_email)) return bad("Another account already uses this email.");

        const hospital_id = withTransaction(db, () => {
          const id = generateUniqueId(db, "Hospital", "HOSP", 3);
          db.prepare(`
            INSERT INTO Hospital (hospital_id, hospital_name, hospital_location, hospital_image, incharge, incharge_email, password_hash, role, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'HOSPITAL_INCHARGE', 1)
          `).run(id, hospital_name, hospital_location, hospital_image, incharge, incharge_email, hashPassword(password));

          const insertDept = db.prepare("INSERT INTO Department (dept_id, dept_name, hospital_id) VALUES (?, ?, ?)");
          for (const name of departments) insertDept.run(generateUniqueId(db, "Department", "DEPT", 3), name, id);

          recordAudit({
            action: "ADMIN_HOSPITAL_CREATED",
            actorHospitalId: user.hospital_id,
            actorIncharge: user.incharge,
            targetId: id,
            details: `Created ${hospital_name} (${id}) with In-Charge ${incharge} <${incharge_email}> and ${departments.length} department(s).`,
          });
          return id;
        });
        return NextResponse.json({ success: true, hospital_id }, { status: 201 });
      }

      case "UPDATE_HOSPITAL": {
        if (!isAdmin) return bad("Only the Network Admin can update hospital accounts.", 403);
        const hospital_id = text(body.hospital_id, 40);
        const existing = db.prepare("SELECT * FROM Hospital WHERE hospital_id = ?").get(hospital_id) as unknown as
          | HospitalRecord
          | undefined;
        if (!existing) return bad("Hospital not found.", 404);

        const hospital_name = text(body.hospital_name);
        const hospital_location = text(body.hospital_location);
        const hospital_image =
          body.hospital_image === undefined ? (existing.hospital_image ?? null) : text(body.hospital_image, 500) || null;
        const incharge = text(body.incharge);
        const incharge_email = text(body.incharge_email).toLowerCase();
        const password = typeof body.password === "string" ? body.password : "";
        const is_active = body.is_active === false ? 0 : 1;

        if (!hospital_name || !hospital_location || !incharge || !incharge_email) {
          return bad("All hospital and In-Charge fields are required.");
        }
        if (!EMAIL_RE.test(incharge_email)) return bad("Enter a valid In-Charge email address.");
        if (emailTaken(incharge_email, hospital_id)) return bad("Another account already uses this email.");
        if (password && password.length < 8) return bad("A new password must be at least 8 characters.");
        if (existing.role === "NETWORK_ADMIN" && is_active === 0) {
          return bad("The Network & Audit Admin account cannot be deactivated.");
        }

        db.prepare(`
          UPDATE Hospital
          SET hospital_name = ?, hospital_location = ?, hospital_image = ?, incharge = ?, incharge_email = ?, is_active = ?
          WHERE hospital_id = ?
        `).run(hospital_name, hospital_location, hospital_image, incharge, incharge_email, is_active, hospital_id);
        if (password) {
          db.prepare("UPDATE Hospital SET password_hash = ? WHERE hospital_id = ?").run(hashPassword(password), hospital_id);
        }

        const changes: string[] = [];
        if (existing.hospital_name !== hospital_name) changes.push(`name → "${hospital_name}"`);
        if (existing.hospital_location !== hospital_location) changes.push("location updated");
        if (existing.incharge !== incharge) changes.push(`In-Charge "${existing.incharge}" → "${incharge}"`);
        if (existing.incharge_email !== incharge_email) changes.push(`email → ${incharge_email}`);
        if (existing.is_active !== is_active) changes.push(is_active ? "account reactivated" : "account deactivated");
        if (password) changes.push("password reset");

        recordAudit({
          action: "ADMIN_HOSPITAL_UPDATED",
          actorHospitalId: user.hospital_id,
          actorIncharge: user.incharge,
          targetId: hospital_id,
          details: `Updated ${hospital_id}: ${changes.length ? changes.join("; ") : "no changes"}.`,
        });
        return NextResponse.json({ success: true });
      }

      case "ADD_DEPARTMENT": {
        const hospital_id = isAdmin ? text(body.hospital_id, 40) : user.hospital_id;
        const dept_name = text(body.dept_name, 120);
        if (!dept_name) return bad("Department name is required.");
        if (!isAdmin && text(body.hospital_id, 40) && text(body.hospital_id, 40) !== user.hospital_id) {
          return bad("You can only add departments to your own hospital.", 403);
        }
        const hospital = db
          .prepare("SELECT hospital_id FROM Hospital WHERE hospital_id = ? AND role = 'HOSPITAL_INCHARGE'")
          .get(hospital_id);
        if (!hospital) return bad("Hospital not found.", 404);
        const duplicate = db
          .prepare("SELECT 1 AS found FROM Department WHERE hospital_id = ? AND dept_name = ? COLLATE NOCASE")
          .get(hospital_id, dept_name);
        if (duplicate) return bad("This hospital already has a department with that name.");

        const dept_id = generateUniqueId(db, "Department", "DEPT", 3);
        db.prepare("INSERT INTO Department (dept_id, dept_name, hospital_id) VALUES (?, ?, ?)").run(dept_id, dept_name, hospital_id);
        recordAudit({
          action: "ADMIN_DEPARTMENT_CREATED",
          actorHospitalId: user.hospital_id,
          actorIncharge: user.incharge,
          targetId: dept_id,
          details: `Added department "${dept_name}" to ${hospital_id}.`,
        });
        return NextResponse.json({ success: true, dept_id }, { status: 201 });
      }

      case "DELETE_DEPARTMENT": {
        const dept_id = text(body.dept_id, 40);
        const dept = db.prepare("SELECT * FROM Department WHERE dept_id = ?").get(dept_id) as unknown as
          | { dept_name: string; hospital_id: string }
          | undefined;
        if (!dept) return bad("Department not found.", 404);
        if (!isAdmin && dept.hospital_id !== user.hospital_id) {
          return bad("You can only remove departments from your own hospital.", 403);
        }
        const { cnt } = db
          .prepare("SELECT COUNT(*) AS cnt FROM Referral WHERE destination_department_id = ?")
          .get(dept_id) as unknown as { cnt: number };
        if (cnt > 0) return bad(`This department has ${cnt} referral(s) on record and cannot be removed.`);

        db.prepare("DELETE FROM Department WHERE dept_id = ?").run(dept_id);
        recordAudit({
          action: "ADMIN_DEPARTMENT_DELETED",
          actorHospitalId: user.hospital_id,
          actorIncharge: user.incharge,
          targetId: dept_id,
          details: `Removed department "${dept.dept_name}" from ${dept.hospital_id}.`,
        });
        return NextResponse.json({ success: true });
      }

      default:
        return bad("Unknown action.");
    }
  } catch (err) {
    console.error("Admin API error:", err);
    return bad("The change could not be saved due to a server error.", 500);
  }
}

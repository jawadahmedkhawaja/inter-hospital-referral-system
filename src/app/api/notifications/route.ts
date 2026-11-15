import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import {
  getHospitalNotifications,
  isNotificationOutageSimulated,
  setNotificationOutageSimulated,
} from "@/lib/notification";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const notifications = user.role === "HOSPITAL_INCHARGE" ? getHospitalNotifications(user.hospital_id) : [];
  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.is_read).length,
    simulateNotificationOutage: isNotificationOutageSimulated(),
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: { action?: string; simulate_outage?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (body.action === "TOGGLE_OUTAGE") {
    if (user.role !== "NETWORK_ADMIN") {
      return NextResponse.json({ error: "Only the Network & Audit Admin can change notification service settings." }, { status: 403 });
    }
    const updated = setNotificationOutageSimulated(body.simulate_outage === true, user.hospital_id, user.incharge);
    return NextResponse.json({ simulateNotificationOutage: updated });
  }

  if (body.action === "MARK_ALL_READ") {
    getDb().prepare("UPDATE Notification SET is_read = 1 WHERE receiving_hospital_id = ?").run(user.hospital_id);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

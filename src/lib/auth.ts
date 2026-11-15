import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, AdminRecord, HospitalRecord, Role } from "./db";

const SESSION_COOKIE_NAME = "ihpras_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface SessionUser {
  hospital_id: string;
  hospital_name: string;
  hospital_location: string;
  incharge: string;
  incharge_email: string;
  role: Role;
}

interface TokenPayload {
  sub: string; // hospital_id
  exp: number; // unix seconds
}

const globalForSecret = globalThis as unknown as { ihprasEphemeralSecret?: string };

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 32) return configured;

  if (!globalForSecret.ihprasEphemeralSecret) {
    globalForSecret.ihprasEphemeralSecret = crypto.randomBytes(48).toString("hex");
    console.warn(
      "[auth] SESSION_SECRET is not set (or shorter than 32 characters). Using a random per-process secret; all sessions will be invalidated on restart."
    );
  }
  return globalForSecret.ihprasEphemeralSecret;
}

function sign(payload: string): Buffer {
  return crypto.createHmac("sha256", getSessionSecret()).update(payload).digest();
}

export function createSessionToken(hospitalId: string): string {
  const payload: TokenPayload = {
    sub: hospitalId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded).toString("base64url")}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  try {
    const [encoded, signature] = token.split(".");
    if (!encoded || !signature) return null;

    const expected = sign(encoded);
    const provided = Buffer.from(signature, "base64url");
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return null;

    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenPayload;
    if (!payload.sub || typeof payload.exp !== "number" || payload.exp < Date.now() / 1000) return null;

    const adminRecord = getDb()
      .prepare("SELECT * FROM Admin WHERE admin_id = ? AND is_active = 1")
      .get(payload.sub) as unknown as AdminRecord | undefined;
    if (adminRecord) {
      return {
        hospital_id: adminRecord.admin_id,
        hospital_name: "Network & Audit Administration",
        hospital_location: "Central Network Governance",
        incharge: adminRecord.admin_name,
        incharge_email: adminRecord.admin_email,
        role: "NETWORK_ADMIN",
      };
    }

    // Always reload from the DB so deactivation / role changes take effect immediately.
    const record = getDb()
      .prepare("SELECT * FROM Hospital WHERE hospital_id = ? AND is_active = 1")
      .get(payload.sub) as unknown as HospitalRecord | undefined;
    if (!record) return null;

    return {
      hospital_id: record.hospital_id,
      hospital_name: record.hospital_name,
      hospital_location: record.hospital_location,
      incharge: record.incharge,
      incharge_email: record.incharge_email,
      role: record.role,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!cookie?.value) return null;
  return verifySessionToken(cookie.value);
}

export const SESSION_COOKIE = {
  name: SESSION_COOKIE_NAME,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.HTTPS === "true",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  },
};

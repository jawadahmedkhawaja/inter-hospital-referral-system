"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/lib/db";

export interface ClientSessionUser {
  hospital_id: string;
  hospital_name: string;
  hospital_location: string;
  hospital_image?: string | null;
  incharge: string;
  incharge_email: string;
  role: Role;
}

export interface DemoAccount {
  hospital_id: string;
  hospital_name: string;
  hospital_location?: string;
  hospital_image?: string | null;
  incharge: string;
  incharge_email: string;
  role: Role;
  default_password: string;
  departments: string[];
}

export interface SessionState {
  authenticated: boolean;
  user: ClientSessionUser | null;
  demoMode: boolean;
  demoAccounts: DemoAccount[];
}

/** Loads the session; redirects to /login when `requireAuth` is set and no session exists. */
export function useSession(requireAuth = true) {
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) {
        if (requireAuth) router.replace("/login");
        return null;
      }
      const data = (await res.json()) as SessionState;
      setSession(data);
      if (requireAuth && !data.authenticated) router.replace("/login");
      return data;
    } catch {
      if (requireAuth) router.replace("/login");
      return null;
    }
  }, [requireAuth, router]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { session, user: session?.user ?? null, refresh };
}

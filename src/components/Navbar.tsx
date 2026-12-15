"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import type { ClientSessionUser } from "./useSession";
import { HospitalLogo, formatDateTime } from "./ui";
import ThemeToggle from "./ThemeToggle";

interface NotificationItem {
  notification_id: string;
  referral_id: string;
  message: string;
  is_read: number;
  created_at: string;
}

const POLL_MS = 10_000;

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<ClientSessionUser | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const sRes = await fetch("/api/auth/session", { cache: "no-store" });
      const s = await sRes.json();
      setUser(s.user ?? null);
      if (!s.authenticated) return;
      const nRes = await fetch("/api/notifications", { cache: "no-store" });
      if (nRes.ok) {
        const n = await nRes.json();
        setNotifications(n.notifications ?? []);
        setUnreadCount(n.unreadCount ?? 0);
      }
    } catch {}
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh, pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [notifOpen]);

  if (pathname === "/login" || !user) return null;

  const isAdmin = user.role === "NETWORK_ADMIN";

  const logout = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.replace("/login");
    }
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "MARK_ALL_READ" }),
    });
    refresh();
  };

  const navLink = (href: string, label: string, icon: React.ReactNode, active: boolean) => (
    <Link
      href={href}
      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-base font-semibold whitespace-nowrap transition ${
        active
          ? "bg-teal-600 text-white shadow-xs"
          : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
      }`}
    >
      {icon}
      {label}
    </Link>
  );

  return (
    <>
      {user.hospital_image && (
        <div
          className="fixed inset-0 z-0 pointer-events-none select-none no-print overflow-hidden"
          aria-hidden="true"
        >
          <img
            src={user.hospital_image}
            alt=""
            className="w-full h-full object-cover object-center scale-[1.02] opacity-40 dark:opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-50/70 via-slate-50/55 to-slate-100/80 dark:from-slate-950/75 dark:via-slate-950/65 dark:to-slate-950/85" />
        </div>
      )}

      <header className="no-print sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            <Link href="/" className="flex items-center gap-3 min-w-0 shrink-0">
              {user.hospital_image ? (
                <HospitalLogo
                  src={user.hospital_image}
                  name={user.hospital_name}
                  className="w-11 h-11 rounded-xl ring-2 ring-teal-500/40"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-linear-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-xs shrink-0">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6" aria-hidden="true">
                    <path d="M8.1958 10.318v9.576L.4531 24v-9.3298zm7.6591-4.162 7.692 4.1616v9.5736L15.8532 24v-9.3302l-7.6577-4.3522ZM8.196 0v9.576L.453 13.8027v-9.648Z" />
                  </svg>
                </div>
              )}
              <div className="hidden sm:block min-w-0 max-w-[190px] xl:max-w-[235px]">
                <div className="font-bold text-lg sm:text-xl tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                  {user.hospital_image ? user.hospital_name : "CareTransfer"}
                </div>
                <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-tight truncate">
                  {user.hospital_image ? user.hospital_location : "Patient Referral & Admission"}
                </div>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1 shrink-0">
              {navLink("/", isAdmin ? "Overview" : "Dashboard", <LayoutDashboard className="w-[18px] h-[18px] shrink-0" />, pathname === "/")}
              {navLink("/referrals", "Referrals", <FileText className="w-[18px] h-[18px] shrink-0" />, pathname.startsWith("/referrals") && pathname !== "/referrals/new")}
              {!isAdmin &&
                navLink("/referrals/new", "New Referral", <FilePlus2 className="w-[18px] h-[18px] shrink-0" />, pathname === "/referrals/new")}
              {navLink(
                "/admin",
                isAdmin ? "Network & Audit" : "My Hospital & Logs",
                <ShieldCheck className="w-[18px] h-[18px] shrink-0" />,
                pathname.startsWith("/admin")
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle />

            {!isAdmin && (
              <div className="relative shrink-0" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                  aria-label={`Notifications (${unreadCount} unread)`}
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] px-1.5 py-0.5 text-xs font-bold bg-rose-500 text-white rounded-full text-center leading-none">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-50">
                    <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                          Incoming Referrals
                        </div>
                        <div className="text-sm text-slate-500 dark:text-slate-400">{user.hospital_name}</div>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-sm text-teal-600 dark:text-teal-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-4 h-4" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-base text-slate-500 dark:text-slate-400">
                          No incoming referral alerts yet.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            type="button"
                            key={n.notification_id}
                            onClick={() => {
                              setNotifOpen(false);
                              router.push(`/referrals/${n.referral_id}`);
                            }}
                            className={`block w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition cursor-pointer ${
                              n.is_read ? "" : "bg-teal-50/60 dark:bg-teal-950/30"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-mono font-semibold text-slate-900 dark:text-white">
                                {n.referral_id}
                              </span>
                              {!n.is_read && (
                                <span className="px-2 py-0.5 text-xs font-bold bg-teal-600 text-white rounded">NEW</span>
                              )}
                            </div>
                            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 mt-1">{n.message}</p>
                            <p className="text-xs text-slate-400 mt-1">{formatDateTime(n.created_at)}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="hidden xl:block pl-3 border-l border-slate-200 dark:border-slate-800 text-right shrink-0">
              <div className="text-sm font-semibold leading-tight text-slate-900 dark:text-white">{user.incharge}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 leading-tight max-w-[180px] truncate">
                {user.hospital_name}
              </div>
            </div>

            <button
              type="button"
              disabled={signingOut}
              onClick={logout}
              className="h-10 shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:border-rose-600 hover:text-white dark:hover:bg-rose-600 dark:hover:text-white disabled:opacity-60 text-sm sm:text-base font-semibold shadow-2xs transition cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{signingOut ? "Signing out…" : "Sign out"}</span>
            </button>
          </div>
        </div>

        {/* Mobile nav */}
        <nav className="md:hidden flex items-center gap-1.5 px-4 pb-2.5 overflow-x-auto">
          {navLink("/", isAdmin ? "Overview" : "Dashboard", <LayoutDashboard className="w-5 h-5" />, pathname === "/")}
          {navLink("/referrals", "Referrals", <FileText className="w-5 h-5" />, pathname.startsWith("/referrals") && pathname !== "/referrals/new")}
          {!isAdmin && navLink("/referrals/new", "New Referral", <FilePlus2 className="w-5 h-5" />, pathname === "/referrals/new")}
          {navLink("/admin", isAdmin ? "Network & Audit" : "My Hospital & Logs", <ShieldCheck className="w-5 h-5" />, pathname.startsWith("/admin"))}
        </nav>
      </header>
    </>
  );
}

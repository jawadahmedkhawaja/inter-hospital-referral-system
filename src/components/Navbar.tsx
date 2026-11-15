"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { clearSessionCache, type ClientSessionUser } from "./useSession";
import { formatDateTime } from "./ui";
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
      clearSessionCache();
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
      prefetch={true}
      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
        active
          ? "bg-teal-600 text-white shadow-xs"
          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
      }`}
    >
      {icon}
      {label}
    </Link>
  );

  return (
    <header className="no-print sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-linear-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-xs">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
                <path d="M8.1958 10.318v9.576L.4531 24v-9.3298zm7.6591-4.162 7.692 4.1616v9.5736L15.8532 24v-9.3302l-7.6577-4.3522ZM8.196 0v9.576L.453 13.8027v-9.648Z" />
              </svg>
            </div>
            <div className="hidden sm:block">
              <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-white leading-tight">
                CareTransfer
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                Patient Referral &amp; Admission
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLink("/", isAdmin ? "Overview" : "Dashboard", <LayoutDashboard className="w-4 h-4" />, pathname === "/")}
            {!isAdmin &&
              navLink("/referrals/new", "New Referral", <FilePlus2 className="w-4 h-4" />, pathname === "/referrals/new")}
            {navLink(
              "/admin",
              isAdmin ? "Network & Audit" : "My Hospital & Logs",
              <ShieldCheck className="w-4 h-4" />,
              pathname.startsWith("/admin")
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          {!isAdmin && (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                aria-label={`Notifications (${unreadCount} unread)`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] px-1 py-0.5 text-[10px] font-bold bg-rose-500 text-white rounded-full text-center leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-50">
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                        Incoming Referrals
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{user.hospital_name}</div>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs text-teal-600 dark:text-teal-400 hover:underline font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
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
                          className={`block w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition cursor-pointer ${
                            n.is_read ? "" : "bg-teal-50/60 dark:bg-teal-950/30"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white">
                              {n.referral_id}
                            </span>
                            {!n.is_read && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-teal-600 text-white rounded">NEW</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.created_at)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="hidden lg:block pl-3 border-l border-slate-200 dark:border-slate-800 text-right">
            <div className="text-xs font-semibold leading-tight text-slate-900 dark:text-white">{user.incharge}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight max-w-[220px] truncate">
              {user.hospital_name}
            </div>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-rose-600 hover:border-rose-600 hover:text-white dark:hover:bg-rose-600 disabled:opacity-60 text-xs font-medium transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      <nav className="md:hidden flex items-center gap-1 px-4 pb-2 overflow-x-auto">
        {navLink("/", isAdmin ? "Overview" : "Dashboard", <LayoutDashboard className="w-4 h-4" />, pathname === "/")}
        {!isAdmin && navLink("/referrals/new", "New Referral", <FilePlus2 className="w-4 h-4" />, pathname === "/referrals/new")}
        {navLink("/admin", isAdmin ? "Network & Audit" : "My Hospital & Logs", <ShieldCheck className="w-4 h-4" />, pathname.startsWith("/admin"))}
      </nav>
    </header>
  );
}

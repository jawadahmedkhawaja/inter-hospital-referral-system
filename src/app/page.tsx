"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, BellRing, CheckCircle2, ChevronRight, Clock, FilePlus2, FileText } from "lucide-react";
import { useSession } from "@/components/useSession";
import {
  Alert,
  DashboardContentSkeleton,
  HospitalLogo,
  PageLoading,
} from "@/components/ui";
import ReferralCharts from "@/components/ReferralCharts";
import type { ReferralFullView } from "@/lib/db";

interface HospitalData {
  incomingReferrals: ReferralFullView[];
  outgoingReferrals: ReferralFullView[];
}

export default function DashboardPage() {
  const { user } = useSession(true);
  const [hospitalData, setHospitalData] = useState<HospitalData | null>(null);
  const [allReferrals, setAllReferrals] = useState<ReferralFullView[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/referrals", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Failed to load referrals.");
      if (result.role === "NETWORK_ADMIN") {
        setAllReferrals(result.allReferrals ?? []);
      } else {
        setHospitalData({
          incomingReferrals: result.incomingReferrals ?? [],
          outgoingReferrals: result.outgoingReferrals ?? [],
        });
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load referrals.");
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, [user, load]);

  if (!user) return <PageLoading />;

  if (user.role === "NETWORK_ADMIN") {
    if (!allReferrals) {
      return (
        <DashboardShell title="Network Overview">
          {error && <Alert tone="error">{error}</Alert>}
          <DashboardContentSkeleton />
        </DashboardShell>
      );
    }

    return (
      <DashboardShell title="Network Overview">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {error && <Alert tone="error">{error}</Alert>}
          <Link href="/referrals?scope=all" className="self-start sm:self-auto px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition inline-flex items-center gap-2">
            View all referrals <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat
            label="Total Network Referrals"
            value={allReferrals.length}
            icon={<ArrowDownLeft className="w-5 h-5 text-teal-600 dark:text-teal-400" />}
            accent="bg-teal-500/10"
            href="/referrals?scope=all"
          />
          <Stat
            label="Emergency & Urgent"
            value={allReferrals.filter((referral) => referral.urgency !== "ROUTINE").length}
            icon={<BellRing className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
            accent="bg-rose-500/10"
            href="/referrals?scope=all&urgency=HIGH"
          />
          <Stat
            label="Accepted Referrals"
            value={`${allReferrals.filter((referral) => referral.status === "ACCEPTED").length}/${allReferrals.length}`}
            icon={<CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
            accent="bg-emerald-500/10"
            href="/referrals?scope=all&status=ACCEPTED"
          />
          <Stat
            label="Escalation Exceptions"
            value={allReferrals.filter((referral) => !!referral.escalation_exception_reason).length}
            icon={<FileText className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
            accent="bg-amber-500/10"
            href="/referrals?scope=all&exception=true"
          />
        </div>
        <ReferralCharts incoming={allReferrals} outgoing={[]} unified />
      </DashboardShell>
    );
  }

  if (!hospitalData) {
    return (
      <DashboardShell title={user.hospital_name}>
        {error && <Alert tone="error">{error}</Alert>}
        <DashboardContentSkeleton />
      </DashboardShell>
    );
  }

  const { incomingReferrals: incoming, outgoingReferrals: outgoing } = hospitalData;
  const allHospitalReferrals = [...incoming, ...outgoing];
  const pendingIncoming = incoming.filter((referral) => (referral.status ?? "PENDING") === "PENDING");
  const pendingCount = allHospitalReferrals.filter((referral) => (referral.status ?? "PENDING") === "PENDING").length;
  const acceptedCount = allHospitalReferrals.filter((referral) => referral.status === "ACCEPTED").length;
  const rejectedCount = allHospitalReferrals.filter((referral) => referral.status === "REJECTED").length;
  const highPriorityCount = allHospitalReferrals.filter((referral) => referral.urgency !== "ROUTINE").length;
  const failedOutgoing = outgoing.filter((referral) => !referral.notification_delivered);

  return (
    <DashboardShell title={user.hospital_name}>
      <div className="bg-white/92 dark:bg-slate-900/92 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <HospitalLogo
            src={user.hospital_image}
            name={user.hospital_name}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl ring-2 ring-teal-500/35 shadow-md"
          />
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="px-3 py-1 text-sm font-mono font-bold bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30 rounded-lg">
                {user.hospital_id}
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">{user.hospital_name}</h1>
            </div>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
              {user.hospital_location} · In-Charge: <strong className="text-slate-900 dark:text-white">{user.incharge}</strong>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/referrals?scope=all" className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-white text-sm font-semibold transition inline-flex items-center gap-2">
            <FileText className="w-4 h-4" /> View referrals
          </Link>
          <Link href="/referrals/new" className="px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition inline-flex items-center gap-2">
            <FilePlus2 className="w-4 h-4" /> New referral
          </Link>
        </div>
      </div>

      {error && <Alert tone="error" title="Could not refresh referrals">{error}</Alert>}
      {failedOutgoing.length > 0 && (
        <Alert tone="warning" title={`${failedOutgoing.length} referral(s) saved without notification delivery`}>
          <Link href="/referrals?scope=OUTGOING&notification=FAILED" className="font-semibold underline underline-offset-2">
            View referrals with failed notifications
          </Link>{" "}
          to retry delivery or contact the receiving hospital.
        </Alert>
      )}
      <section className="bg-white/92 dark:bg-slate-900/92 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Statistics</h2>
          <span className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">
            {rejectedCount > 0 ? `${acceptedCount} accepted · ${rejectedCount} rejected` : `${acceptedCount} accepted`}
          </span>
        </div>
        <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Stat
            compact
            label="Total Referrals"
            value={allHospitalReferrals.length}
            sub="Hospital activity"
            icon={<FileText className="w-5 h-5 text-teal-600 dark:text-teal-400" />}
            accent="bg-teal-500/10"
            href="/referrals?scope=all"
          />
          <Stat
            compact
            label="Pending Review"
            value={pendingCount}
            sub={pendingIncoming.length > 0 ? `${pendingIncoming.length} awaiting reply` : "All reviewed"}
            highlight={pendingIncoming.length > 0}
            icon={<BellRing className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
            accent="bg-rose-500/10"
            href="/referrals?scope=all&status=PENDING"
          />
          <Stat
            compact
            label="Accepted Cases"
            value={acceptedCount}
            sub="Approved admissions"
            icon={<CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
            accent="bg-emerald-500/10"
            href="/referrals?scope=all&status=ACCEPTED"
          />
          <Stat
            compact
            label="High Priority"
            value={highPriorityCount}
            sub="Emergency & urgent"
            icon={<Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
            accent="bg-amber-500/10"
            href="/referrals?scope=all&urgency=HIGH"
          />
        </div>
      </section>
      <ReferralCharts incoming={incoming} outgoing={outgoing} unified />
    </DashboardShell>
  );
}

function DashboardShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">{title}</h1>
      </header>
      {children}
    </main>
  );
}

function Stat({
  label,
  value,
  sub,
  highlight = false,
  compact = false,
  icon,
  accent,
  href,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  highlight?: boolean;
  compact?: boolean;
  icon: React.ReactNode;
  accent: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      aria-label={`View ${label.toLowerCase()} referrals`}
      className={`block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 hover:-translate-y-0.5 hover:border-teal-500/60 hover:shadow-md transition ${
        compact
          ? "bg-slate-50/85 dark:bg-slate-800/45 p-4 rounded-xl"
          : "bg-white/92 dark:bg-slate-900/92 backdrop-blur-md p-5 rounded-2xl"
      } border shadow-xs ${
        highlight
          ? "border-rose-400/80 dark:border-rose-700 ring-2 ring-rose-500/20"
          : "border-slate-200 dark:border-slate-800"
      }`}
    >
      <div className="flex items-center justify-between text-sm sm:text-base font-semibold text-slate-600 dark:text-slate-300 gap-2">
        <span>{label}</span>
        <span className={`p-2 rounded-xl shrink-0 ${accent}`}>{icon}</span>
      </div>
      <div className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-2">{value}</div>
      {sub && <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">{sub}</div>}
      <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
        View referrals <ChevronRight className="w-3.5 h-3.5" />
      </div>
    </Link>
  );
}

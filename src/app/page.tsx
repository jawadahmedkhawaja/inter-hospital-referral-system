"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FilePlus2,
  FileText,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { useSession } from "@/components/useSession";
import {
  Alert,
  DashboardContentSkeleton,
  HospitalLogo,
  PageLoading,
  StatusBadge,
  UrgencyBadge,
  formatDateTime,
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
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [tab, setTab] = useState<"INCOMING" | "OUTGOING" | "ALL">("INCOMING");
  const [query, setQuery] = useState("");
  const [urgency, setUrgency] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [exceptionsOnly, setExceptionsOnly] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/referrals", { cache: "no-store" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to load referrals.");
      const data = await res.json();
      if (data.role === "NETWORK_ADMIN") {
        setAllReferrals(data.allReferrals ?? []);
      } else {
        setHospitalData({
          incomingReferrals: data.incomingReferrals ?? [],
          outgoingReferrals: data.outgoingReferrals ?? [],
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
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [user, load]);

  const scrollToReferralList = () => {
    requestAnimationFrame(() =>
      document.getElementById("referral-list")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  };

  const showHospitalReferrals = (
    nextTab: "INCOMING" | "OUTGOING" | "ALL",
    nextStatus: string,
    nextUrgency: string
  ) => {
    setTab(nextTab);
    setStatusFilter(nextStatus);
    setUrgency(nextUrgency);
    setQuery("");
    scrollToReferralList();
  };

  const respondReferral = async (
    referralId: string,
    action: "ACCEPT_REFERRAL" | "REJECT_REFERRAL",
    note?: string
  ) => {
    setNotice(null);
    if (action === "REJECT_REFERRAL" && (!note || note.trim().length < 5)) {
      setNotice({ tone: "error", text: "Enter a rejection reason (at least 5 characters) before rejecting." });
      return;
    }
    setBusyId(referralId);
    try {
      const res = await fetch(`/api/referrals/${encodeURIComponent(referralId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, response_note: note?.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ tone: "error", text: data.error ?? "Could not update referral." });
        return;
      }
      setRejectingId(null);
      setRejectReason("");
      setNotice({
        tone: "success",
        text:
          action === "ACCEPT_REFERRAL"
            ? `Referral ${referralId} accepted. Referring hospital has been informed.`
            : `Referral ${referralId} rejected. Referring hospital has been informed.`,
      });
      await load();
    } catch {
      setNotice({ tone: "error", text: "No response from the server." });
    } finally {
      setBusyId(null);
    }
  };

  if (!user) return <PageLoading />;

  if (user.role === "NETWORK_ADMIN") {
    const adminQuery = query.trim().toLowerCase();
    const filteredAdmin = (allReferrals ?? []).filter(
      (r) =>
        (urgency === "ALL" || (urgency === "HIGH" ? r.urgency !== "ROUTINE" : r.urgency === urgency)) &&
        (statusFilter === "ALL" || (r.status ?? "PENDING") === statusFilter) &&
        (!exceptionsOnly || !!r.escalation_exception_reason) &&
        (!adminQuery ||
          [
            r.referral_id,
            r.patient_name,
            r.patient_mrn ?? "",
            r.referring_hospital_name,
            r.receiving_hospital_name,
            r.destination_department_name,
            r.presenting_condition,
          ]
            .join(" ")
            .toLowerCase()
            .includes(adminQuery))
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Network Overview</h1>
          <Link
            href="/admin"
            className="self-start sm:self-auto px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm sm:text-base font-semibold transition shadow-xs"
          >
            Manage Hospitals &amp; Audit Log
          </Link>
        </div>

        {error && <Alert tone="error">{error}</Alert>}
        {!allReferrals ? (
          <DashboardContentSkeleton />
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Stat
                label="Total Network Referrals"
                value={allReferrals.length}
                icon={<ArrowDownLeft className="w-5 h-5 text-teal-600 dark:text-teal-400" />}
                accent="bg-teal-500/10"
                onClick={() => {
                  setUrgency("ALL");
                  setStatusFilter("ALL");
                  setExceptionsOnly(false);
                  setQuery("");
                  scrollToReferralList();
                }}
              />
              <Stat
                label="Emergency & Urgent"
                value={allReferrals.filter((r) => r.urgency !== "ROUTINE").length}
                icon={<BellRing className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
                accent="bg-rose-500/10"
                onClick={() => {
                  setUrgency("HIGH");
                  setStatusFilter("ALL");
                  setExceptionsOnly(false);
                  setQuery("");
                  scrollToReferralList();
                }}
              />
              <Stat
                label="Accepted Referrals"
                value={`${allReferrals.filter((r) => r.status === "ACCEPTED").length}/${allReferrals.length}`}
                icon={<CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
                accent="bg-emerald-500/10"
                onClick={() => {
                  setUrgency("ALL");
                  setStatusFilter("ACCEPTED");
                  setExceptionsOnly(false);
                  setQuery("");
                  scrollToReferralList();
                }}
              />
              <Stat
                label="Escalation Exceptions"
                value={allReferrals.filter((r) => !!r.escalation_exception_reason).length}
                icon={<FileText className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
                accent="bg-amber-500/10"
                onClick={() => {
                  setUrgency("ALL");
                  setStatusFilter("ALL");
                  setExceptionsOnly(true);
                  setQuery("");
                  scrollToReferralList();
                }}
              />
            </div>

            <ReferralCharts incoming={allReferrals} outgoing={allReferrals} />

            <div id="referral-list" className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden scroll-mt-24">
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 sm:items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
                <div className="text-sm sm:text-base font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  All Network Referrals ({filteredAdmin.length})
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search patient, reference, hospital…"
                      aria-label="Search referrals"
                      className="pl-10 pr-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-teal-600 outline-none w-64"
                    />
                  </div>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    aria-label="Filter by urgency"
                    className="px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="ALL">All urgencies</option>
                    <option value="EMERGENCY">Emergency</option>
                    <option value="URGENT">Urgent</option>
                    <option value="HIGH">Emergency &amp; urgent</option>
                    <option value="ROUTINE">Routine</option>
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by decision status"
                    className="px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="PENDING">Pending Acceptance</option>
                    <option value="ACCEPTED">Accepted</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={exceptionsOnly}
                      onChange={(e) => setExceptionsOnly(e.target.checked)}
                      className="accent-teal-600"
                    />
                    Escalation exceptions only
                  </label>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm sm:text-base">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-sm font-semibold text-slate-700 dark:text-slate-200 text-left border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-5 py-4">Reference</th>
                      <th className="px-5 py-4">Patient</th>
                      <th className="px-5 py-4">Urgency</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4">Referring Hospital</th>
                      <th className="px-5 py-4">Designated Hospital → Department</th>
                      <th className="px-5 py-4">Submitted</th>
                      <th className="px-5 py-4 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredAdmin.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-5 py-10 text-center text-base text-slate-500">
                          No matching referrals found.
                        </td>
                      </tr>
                    )}
                    {filteredAdmin.map((r) => (
                      <tr key={r.referral_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <td className="px-5 py-4 font-mono text-sm font-semibold">
                          <Link href={`/referrals/${encodeURIComponent(r.referral_id)}`} className="text-teal-700 hover:underline dark:text-teal-300">
                            {r.referral_id}
                          </Link>
                        </td>
                        <td className="px-5 py-4">
                          <Link href={`/referrals/${encodeURIComponent(r.referral_id)}`} className="text-base font-semibold text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300">
                            {r.patient_name}
                          </Link>
                          <div className="text-sm text-slate-500 dark:text-slate-400">
                            {r.patient_age}y · {r.patient_gender}
                            {r.patient_mrn ? ` · ${r.patient_mrn}` : ""}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <UrgencyBadge urgency={r.urgency} />
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                            <HospitalLogo src={r.referring_hospital_image} name={r.referring_hospital_name} className="w-7 h-7 rounded-lg" />
                            <span>{r.referring_hospital_name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-sm">
                          <div className="flex items-center gap-2">
                            <HospitalLogo src={r.receiving_hospital_image} name={r.receiving_hospital_name} className="w-7 h-7 rounded-lg" />
                            <span>
                              <span className="font-semibold">{r.receiving_hospital_name}</span> → {r.destination_department_name}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-400">{formatDateTime(r.referral_date)}</td>
                        <td className="px-5 py-4 text-right">
                          <Link
                            href={`/referrals/${encodeURIComponent(r.referral_id)}`}
                            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition"
                          >
                            Open <ChevronRight className="w-4 h-4" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  const incoming = hospitalData?.incomingReferrals ?? [];
  const outgoing = hospitalData?.outgoingReferrals ?? [];

  const allHospitalReferrals = [...incoming, ...outgoing];
  const pendingIncoming = incoming.filter((r) => (r.status ?? "PENDING") === "PENDING");
  const totalPendingCount = allHospitalReferrals.filter((r) => (r.status ?? "PENDING") === "PENDING").length;
  const totalAcceptedCount = allHospitalReferrals.filter((r) => r.status === "ACCEPTED").length;
  const totalRejectedCount = allHospitalReferrals.filter((r) => r.status === "REJECTED").length;
  const highPriorityCount = allHospitalReferrals.filter((r) => r.urgency !== "ROUTINE").length;

  const acceptedOutgoing = outgoing.filter((r) => r.status === "ACCEPTED");
  const rejectedOutgoing = outgoing.filter((r) => r.status === "REJECTED");
  const pendingOutgoing = outgoing.filter((r) => (r.status ?? "PENDING") === "PENDING");
  const failedOutgoing = outgoing.filter((r) => !r.notification_delivered);

  const rawList =
    tab === "INCOMING" ? incoming : tab === "OUTGOING" ? outgoing : allHospitalReferrals;
  const sortedList =
    tab === "INCOMING"
      ? [...rawList].sort((a, b) => {
          const ap = (a.status ?? "PENDING") === "PENDING" ? 0 : 1;
          const bp = (b.status ?? "PENDING") === "PENDING" ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return b.referral_date.localeCompare(a.referral_date);
        })
      : rawList;

  const q = query.trim().toLowerCase();
  const filtered = sortedList.filter(
    (r) =>
      (urgency === "ALL" || (urgency === "HIGH" ? r.urgency !== "ROUTINE" : r.urgency === urgency)) &&
      (statusFilter === "ALL" || (r.status ?? "PENDING") === statusFilter) &&
      (!q ||
        [
          r.referral_id,
          r.patient_name,
          r.referring_hospital_name,
          r.receiving_hospital_name,
          r.destination_department_name,
          r.presenting_condition,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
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
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">{user.hospital_name}</h1>
            </div>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 mt-1.5">
              {user.hospital_location} · In-Charge: <strong className="text-slate-900 dark:text-white">{user.incharge}</strong>
            </p>
          </div>
        </div>
        <Link
          href="/referrals/new"
          className="self-start md:self-auto px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-base font-semibold shadow-xs transition flex items-center gap-2.5 shrink-0"
        >
          <FilePlus2 className="w-5 h-5" /> New Patient Referral
        </Link>
      </div>

      {error && <Alert tone="error" title="Could not refresh referrals">{error}</Alert>}
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      {failedOutgoing.length > 0 && (
        <Alert tone="warning" title={`${failedOutgoing.length} referral(s) saved without notification delivery`}>
          Open any outgoing referral marked &quot;Notification failed&quot; to retry delivery, or contact the receiving hospital directly.
        </Alert>
      )}

      {!hospitalData ? (
        <DashboardContentSkeleton />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* DIV 1 (LEFT): Statistics Section (no Incoming/Outgoing tabs or list) */}
          <div className="md:col-span-5 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Statistics</h2>
              <span className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">
                {totalRejectedCount > 0 ? `${totalAcceptedCount} accepted · ${totalRejectedCount} rejected` : `${totalAcceptedCount} accepted`}
              </span>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 gap-3.5">
                <Stat
                  compact
                  label="Total Referrals"
                  value={allHospitalReferrals.length}
                  sub="Hospital activity"
                  icon={<FileText className="w-5 h-5 text-teal-600 dark:text-teal-400" />}
                  accent="bg-teal-500/10"
                  onClick={() => showHospitalReferrals("ALL", "ALL", "ALL")}
                />
                <Stat
                  compact
                  label="Pending Review"
                  value={totalPendingCount}
                  sub={pendingIncoming.length > 0 ? `${pendingIncoming.length} awaiting reply` : "All reviewed"}
                  highlight={pendingIncoming.length > 0}
                  icon={<BellRing className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
                  accent="bg-rose-500/10"
                  onClick={() => showHospitalReferrals("ALL", "PENDING", "ALL")}
                />
                <Stat
                  compact
                  label="Accepted Cases"
                  value={totalAcceptedCount}
                  sub="Approved admissions"
                  icon={<CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
                  accent="bg-emerald-500/10"
                  onClick={() => showHospitalReferrals("ALL", "ACCEPTED", "ALL")}
                />
                <Stat
                  compact
                  label="High Priority"
                  value={highPriorityCount}
                  sub="Emergency & urgent"
                  icon={<Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
                  accent="bg-amber-500/10"
                  onClick={() => showHospitalReferrals("ALL", "ALL", "HIGH")}
                />
              </div>

              <ReferralCharts incoming={incoming} outgoing={outgoing} unified />
            </div>
          </div>

          {/* DIV 2 (RIGHT): Incoming (first) & Outgoing Tabs Section */}
          <div id="referral-list" className="md:col-span-7 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden scroll-mt-24">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="flex flex-wrap items-center gap-2.5">
                <TabButton active={tab === "ALL"} onClick={() => setTab("ALL")}>
                  <FileText className="w-4 h-4" />
                  <span>All ({allHospitalReferrals.length})</span>
                </TabButton>
                <TabButton
                  active={tab === "INCOMING"}
                  onClick={() => setTab("INCOMING")}
                  blinking={pendingIncoming.length > 0}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>Incoming ({incoming.length})</span>
                  {pendingIncoming.length > 0 && (
                    <span className="ml-1 inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-bold rounded-full bg-rose-600 text-white animate-pulse">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-85" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                      </span>
                      {pendingIncoming.length} New
                    </span>
                  )}
                </TabButton>

                <TabButton active={tab === "OUTGOING"} onClick={() => setTab("OUTGOING")}>
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Outgoing ({outgoing.length})</span>
                  {(acceptedOutgoing.length > 0 || rejectedOutgoing.length > 0) && (
                    <span className="ml-1 px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      {acceptedOutgoing.length}✓ {rejectedOutgoing.length > 0 ? `/ ${rejectedOutgoing.length}✕` : ""}
                    </span>
                  )}
                </TabButton>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search reference, patient, department…"
                    aria-label="Search referrals"
                    className="pl-10 pr-3.5 py-2 text-sm sm:text-base rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-full outline-none focus:border-teal-600"
                  />
                </div>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value)}
                  aria-label="Filter by urgency"
                  className="px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-teal-600"
                >
                  <option value="ALL">All urgencies</option>
                  <option value="EMERGENCY">Emergency</option>
                  <option value="URGENT">Urgent</option>
                  <option value="ROUTINE">Routine</option>
                  <option value="HIGH">Emergency &amp; urgent</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-teal-600"
                >
                  <option value="ALL">All statuses</option>
                  <option value="PENDING">Pending Acceptance</option>
                  <option value="ACCEPTED">Accepted</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>

            {tab === "OUTGOING" && outgoing.length > 0 && (
              <div className="px-5 py-3 bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-bold text-slate-700 dark:text-slate-200">Hospital Response Summary:</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {acceptedOutgoing.length} Accepted
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold border border-rose-500/30">
                  <XCircle className="w-3.5 h-3.5" /> {rejectedOutgoing.length} Rejected
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold border border-amber-500/30">
                  <Clock className="w-3.5 h-3.5" /> {pendingOutgoing.length} Pending
                </span>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="p-12 text-center">
                <FileText className="w-9 h-9 text-slate-400 mx-auto" />
                <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
                  {rawList.length === 0
                    ? tab === "INCOMING"
                      ? "No referrals have been directed to your hospital yet."
                      : tab === "OUTGOING"
                        ? "Your hospital has not submitted any referrals yet."
                        : "Your hospital has no referrals yet."
                    : "No referrals match your search or filters."}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((r) => {
                  const isIncoming = r.receiving_hospital_id === user.hospital_id;
                  const status = r.status ?? "PENDING";
                  const isPendingIncoming = isIncoming && status === "PENDING";
                  const isBusy = busyId === r.referral_id;
                  const isRejecting = rejectingId === r.referral_id;

                  return (
                    <li
                      key={r.referral_id}
                      className={`p-5 sm:p-6 transition ${
                        isPendingIncoming
                          ? "referral-pending-blink"
                          : "hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <Link
                              href={`/referrals/${r.referral_id}`}
                              className="font-mono text-sm font-bold px-3 py-1 rounded-lg bg-slate-900 dark:bg-slate-800 text-teal-300 hover:bg-teal-700 hover:text-white transition"
                            >
                              {r.referral_id}
                            </Link>
                            <UrgencyBadge urgency={r.urgency} />
                            {isPendingIncoming ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full bg-rose-600 text-white animate-pulse shadow-xs">
                                <span className="relative flex h-2 w-2">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-90" />
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                                </span>
                                NEW · PENDING ACCEPTANCE
                              </span>
                            ) : (
                              <StatusBadge status={status} />
                            )}
                            {!isIncoming && !r.notification_delivered && (
                              <span className="px-2.5 py-0.5 text-xs font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30 rounded-full">
                                Notification failed
                              </span>
                            )}
                            {r.escalation_exception_reason && (
                              <span className="px-2.5 py-0.5 text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 rounded-full">
                                Escalation recorded
                              </span>
                            )}
                          </div>

                          <Link
                            href={`/referrals/${r.referral_id}`}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-600 hover:text-white text-slate-700 dark:text-slate-200 text-sm font-semibold transition shrink-0"
                          >
                            Open <ChevronRight className="w-4 h-4" />
                          </Link>
                        </div>

                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <Link
                            href={`/referrals/${r.referral_id}`}
                            className="text-base sm:text-lg font-bold text-slate-900 dark:text-white hover:text-teal-700 dark:hover:text-teal-400 transition"
                          >
                            {r.patient_name}
                          </Link>
                          <span className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
                            {r.patient_age}y · {r.patient_gender}
                          </span>
                        </div>

                        <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">
                          {r.presenting_condition}
                        </p>

                        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600 dark:text-slate-400">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Building2 className="w-4 h-4" />
                            {isIncoming
                              ? `From ${r.referring_hospital_name}`
                              : `To ${r.receiving_hospital_name} → ${r.destination_department_name}`}
                          </span>
                          {isIncoming && (
                            <span className="font-semibold text-teal-700 dark:text-teal-400">
                              Department: {r.destination_department_name}
                            </span>
                          )}
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4" />
                            {formatDateTime(r.referral_date)}
                          </span>
                        </div>

                        {/* Outgoing tab: clear decision notice informing referring hospital */}
                        {!isIncoming && status !== "PENDING" && (
                          <div
                            className={`mt-1 rounded-xl border p-3.5 text-sm ${
                              status === "ACCEPTED"
                                ? "bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100"
                                : "bg-rose-50/90 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800 text-rose-950 dark:text-rose-100"
                            }`}
                          >
                            <div className="flex items-center gap-2 font-bold">
                              {status === "ACCEPTED" ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                              )}
                              <span>
                                {status === "ACCEPTED"
                                  ? `Accepted by ${r.receiving_hospital_name}`
                                  : `Rejected by ${r.receiving_hospital_name}`}
                              </span>
                            </div>
                            {r.response_note && (
                              <p className="mt-1 text-sm leading-relaxed">{r.response_note}</p>
                            )}
                            <p className="mt-1 text-xs opacity-75">
                              {r.responded_by ?? r.receiving_incharge} · {formatDateTime(r.responded_at)}
                            </p>
                          </div>
                        )}

                        {/* Incoming tab: Accept / Reject controls for pending referrals */}
                        {isPendingIncoming && (
                          <div className="pt-1 space-y-2.5">
                            {!isRejecting ? (
                              <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => respondReferral(r.referral_id, "ACCEPT_REFERRAL")}
                                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                                >
                                  <Check className="w-4 h-4" />
                                  {isBusy ? "Saving…" : "Accept Referral"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setRejectingId(r.referral_id);
                                    setRejectReason("");
                                  }}
                                  className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-600 disabled:opacity-60 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                                >
                                  <X className="w-4 h-4" /> Reject
                                </button>
                              </div>
                            ) : (
                              <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-white/95 dark:bg-slate-900 p-3.5 space-y-2.5">
                                <label
                                  htmlFor={`reject-${r.referral_id}`}
                                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                                >
                                  Reason for rejecting {r.referral_id} (sent to {r.referring_hospital_name}){" "}
                                  <span className="text-rose-600">*</span>
                                </label>
                                <input
                                  id={`reject-${r.referral_id}`}
                                  value={rejectReason}
                                  onChange={(e) => setRejectReason(e.target.value)}
                                  placeholder="e.g. Ward bed full; divert or hold patient pending bed release…"
                                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-rose-600"
                                />
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => respondReferral(r.referral_id, "REJECT_REFERRAL", rejectReason)}
                                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                                  >
                                    {isBusy ? "Sending…" : "Confirm Reject"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setRejectingId(null);
                                      setRejectReason("");
                                    }}
                                    className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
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
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  highlight?: boolean;
  compact?: boolean;
  icon: React.ReactNode;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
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
    </button>
  );
}

function TabButton({
  active,
  onClick,
  blinking = false,
  children,
}: {
  active: boolean;
  onClick: () => void;
  blinking?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 sm:px-5 py-2.5 rounded-xl text-sm sm:text-base font-semibold flex items-center gap-2 cursor-pointer transition ${
        active
          ? "bg-teal-600 text-white shadow-xs"
          : blinking
            ? "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-700"
            : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

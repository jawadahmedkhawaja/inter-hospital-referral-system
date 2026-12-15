"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/useSession";
import {
  Alert,
  PageLoading,
  StatusBadge,
  UrgencyBadge,
  formatDateTime,
} from "@/components/ui";
import type { ReferralFullView } from "@/lib/db";
import { ArrowDownLeft, ArrowUpRight, Check, ChevronRight, FilePlus2, FileText, Search, X } from "lucide-react";

interface ReferralData {
  role: string;
  allReferrals?: ReferralFullView[];
  incomingReferrals?: ReferralFullView[];
  outgoingReferrals?: ReferralFullView[];
}

type ReferralScope = "ALL" | "INCOMING" | "OUTGOING";

export default function ReferralsPage() {
  const { user } = useSession(true);
  const [data, setData] = useState<ReferralData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [scope, setScope] = useState<ReferralScope>("ALL");
  const [query, setQuery] = useState("");
  const [urgency, setUrgency] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [notification, setNotification] = useState("ALL");
  const [department, setDepartment] = useState("ALL");
  const [exceptionsOnly, setExceptionsOnly] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/referrals", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Failed to load referrals.");
      setData(result);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load referrals.");
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedScope = params.get("scope")?.toUpperCase();
    if (requestedScope === "INCOMING" || requestedScope === "OUTGOING" || requestedScope === "ALL") {
      setScope(requestedScope);
    }
    setUrgency(params.get("urgency") ?? "ALL");
    setStatus(params.get("status") ?? "ALL");
    setNotification(params.get("notification") ?? "ALL");
    setDepartment(params.get("department") ?? "ALL");
    setExceptionsOnly(params.get("exception") === "true");
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, [user, load]);

  const isAdmin = user?.role === "NETWORK_ADMIN";
  const incoming = data?.incomingReferrals ?? [];
  const outgoing = data?.outgoingReferrals ?? [];
  const allReferrals = isAdmin
    ? data?.allReferrals ?? []
    : scope === "INCOMING"
      ? incoming
      : scope === "OUTGOING"
        ? outgoing
        : [...incoming, ...outgoing];

  const departments = useMemo(
    () => [...new Set(allReferrals.map((referral) => referral.destination_department_name))].sort(),
    [allReferrals]
  );
  const filterSelectClass =
    "px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white";
  const normalizedQuery = query.trim().toLowerCase();
  const filteredReferrals = allReferrals
    .filter(
      (referral) =>
        (urgency === "ALL" ||
          (urgency === "HIGH" ? referral.urgency !== "ROUTINE" : referral.urgency === urgency)) &&
        (status === "ALL" || (referral.status ?? "PENDING") === status) &&
        (notification === "ALL" ||
          (notification === "DELIVERED"
            ? referral.notification_delivered === 1
            : referral.notification_delivered !== 1)) &&
        (department === "ALL" || referral.destination_department_name === department) &&
        (!exceptionsOnly || !!referral.escalation_exception_reason) &&
        (!normalizedQuery ||
          [
            referral.referral_id,
            referral.patient_name,
            referral.patient_mrn ?? "",
            referral.referring_hospital_name,
            referral.receiving_hospital_name,
            referral.destination_department_name,
            referral.presenting_condition,
          ]
            .join(" ")
            .toLowerCase()
            .includes(normalizedQuery))
    )
    .sort((a, b) => {
      const aPendingIncoming = !isAdmin && a.receiving_hospital_id === user?.hospital_id && (a.status ?? "PENDING") === "PENDING";
      const bPendingIncoming = !isAdmin && b.receiving_hospital_id === user?.hospital_id && (b.status ?? "PENDING") === "PENDING";
      if (aPendingIncoming !== bPendingIncoming) return aPendingIncoming ? -1 : 1;
      return b.referral_date.localeCompare(a.referral_date);
    });

  const respondReferral = async (referralId: string, action: "ACCEPT_REFERRAL" | "REJECT_REFERRAL", note?: string) => {
    setNotice(null);
    if (action === "REJECT_REFERRAL" && (!note || note.trim().length < 5)) {
      setNotice({ tone: "error", text: "Enter a rejection reason (at least 5 characters) before rejecting." });
      return;
    }

    setBusyId(referralId);
    try {
      const response = await fetch(`/api/referrals/${encodeURIComponent(referralId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, response_note: note?.trim() }),
      });
      const result = await response.json();
      if (!response.ok) {
        setNotice({ tone: "error", text: result.error ?? "Could not update referral." });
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

  if (!user) return <PageLoading label="Loading referrals" />;
  if (!data && !error) return <PageLoading label="Loading referrals" />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Referrals</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search, filter, and open referral records.
          </p>
        </div>
        {!isAdmin && (
          <Link
            href="/referrals/new"
            className="self-start sm:self-auto px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition inline-flex items-center gap-2"
          >
            <FilePlus2 className="w-4 h-4" /> New referral
          </Link>
        )}
      </div>

      {error && <Alert tone="error" title="Could not load referrals">{error}</Alert>}
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <section className="bg-white/95 dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
          {!isAdmin && (
            <div className="flex flex-wrap gap-2">
              <ScopeButton active={scope === "ALL"} onClick={() => setScope("ALL")}>
                <FileText className="w-4 h-4" /> All ({incoming.length + outgoing.length})
              </ScopeButton>
              <ScopeButton active={scope === "INCOMING"} onClick={() => setScope("INCOMING")}>
                <ArrowDownLeft className="w-4 h-4" /> Incoming ({incoming.length})
              </ScopeButton>
              <ScopeButton active={scope === "OUTGOING"} onClick={() => setScope("OUTGOING")}>
                <ArrowUpRight className="w-4 h-4" /> Outgoing ({outgoing.length})
              </ScopeButton>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search patient, reference, hospital…"
                aria-label="Search referrals"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-teal-600"
              />
            </div>
            <select value={urgency} onChange={(event) => setUrgency(event.target.value)} aria-label="Filter by urgency" className={filterSelectClass}>
              <option value="ALL">All urgencies</option>
              <option value="HIGH">Emergency &amp; urgent</option>
              <option value="EMERGENCY">Emergency</option>
              <option value="URGENT">Urgent</option>
              <option value="ROUTINE">Routine</option>
            </select>
            <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status" className={filterSelectClass}>
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending acceptance</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="REJECTED">Rejected</option>
            </select>
            {departments.length > 0 && (
              <select value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Filter by department" className={filterSelectClass}>
                <option value="ALL">All departments</option>
                {departments.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            )}
            <select value={notification} onChange={(event) => setNotification(event.target.value)} aria-label="Filter by notification delivery" className={filterSelectClass}>
              <option value="ALL">All notifications</option>
              <option value="DELIVERED">Notification delivered</option>
              <option value="FAILED">Notification failed</option>
            </select>
            {isAdmin && (
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={exceptionsOnly} onChange={(event) => setExceptionsOnly(event.target.checked)} className="accent-teal-600" />
                Escalation exceptions only
              </label>
            )}
          </div>
        </div>

        <div className="px-5 py-3 text-sm text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
          Showing {filteredReferrals.length} of {allReferrals.length} referrals
        </div>

        {filteredReferrals.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-9 h-9 text-slate-400 mx-auto" />
            <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
              {data && allReferrals.length === 0 ? "No referrals are available." : "No referrals match these filters."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredReferrals.map((referral) => {
              const isIncoming = !isAdmin && referral.receiving_hospital_id === user.hospital_id;
              const isPendingIncoming = isIncoming && (referral.status ?? "PENDING") === "PENDING";
              const isRejecting = rejectingId === referral.referral_id;
              const isBusy = busyId === referral.referral_id;

              return (
                <li key={referral.referral_id} className="p-5 sm:p-6 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link href={`/referrals/${encodeURIComponent(referral.referral_id)}`} className="font-mono text-sm font-bold px-3 py-1 rounded-lg bg-slate-900 dark:bg-slate-800 text-teal-300 hover:bg-teal-700 hover:text-white transition">
                      {referral.referral_id}
                    </Link>
                    <UrgencyBadge urgency={referral.urgency} />
                    <StatusBadge status={referral.status} />
                    {referral.escalation_exception_reason && (
                      <span className="px-2.5 py-0.5 text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 rounded-full">
                        Escalation recorded
                      </span>
                    )}
                    {!referral.notification_delivered && (
                      <span className="px-2.5 py-0.5 text-xs font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30 rounded-full">
                        Notification failed
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                    <Link href={`/referrals/${encodeURIComponent(referral.referral_id)}`} className="text-base sm:text-lg font-bold text-slate-900 dark:text-white hover:text-teal-700 dark:hover:text-teal-400 transition">
                      {referral.patient_name}
                    </Link>
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      {referral.patient_age}y · {referral.patient_gender}
                      {referral.patient_mrn ? ` · MRN ${referral.patient_mrn}` : ""}
                    </span>
                  </div>
                  <p className="mt-2 text-sm sm:text-base text-slate-700 dark:text-slate-300 line-clamp-2">
                    {referral.presenting_condition}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600 dark:text-slate-400">
                    <span>{referral.referring_hospital_name} → {referral.receiving_hospital_name}</span>
                    <span>Department: {referral.destination_department_name}</span>
                    <span>{formatDateTime(referral.referral_date)}</span>
                  </div>
                  {referral.response_note && (
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                      <strong>Response:</strong> {referral.response_note}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <Link href={`/referrals/${encodeURIComponent(referral.referral_id)}`} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-600 hover:text-white text-slate-700 dark:text-slate-200 text-sm font-semibold transition">
                      Open details <ChevronRight className="w-4 h-4" />
                    </Link>
                    {isPendingIncoming && !isRejecting && (
                      <>
                        <button type="button" disabled={isBusy} onClick={() => respondReferral(referral.referral_id, "ACCEPT_REFERRAL")} className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-1.5">
                          <Check className="w-4 h-4" /> {isBusy ? "Saving…" : "Accept"}
                        </button>
                        <button type="button" disabled={isBusy} onClick={() => { setRejectingId(referral.referral_id); setRejectReason(""); }} className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-1.5">
                          <X className="w-4 h-4" /> Reject
                        </button>
                      </>
                    )}
                  </div>
                  {isPendingIncoming && isRejecting && (
                    <div className="mt-3 flex flex-col sm:flex-row gap-2">
                      <input
                        value={rejectReason}
                        onChange={(event) => setRejectReason(event.target.value)}
                        maxLength={500}
                        placeholder="Clinical reason for rejection (minimum 5 characters)"
                        aria-label="Rejection reason"
                        className="flex-1 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-sm"
                      />
                      <button type="button" disabled={isBusy} onClick={() => respondReferral(referral.referral_id, "REJECT_REFERRAL", rejectReason)} className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold">
                        {isBusy ? "Sending…" : "Confirm rejection"}
                      </button>
                      <button type="button" onClick={() => { setRejectingId(null); setRejectReason(""); }} className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold">
                        Cancel
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function ScopeButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition ${
        active
          ? "bg-teal-600 text-white shadow-xs"
          : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, BellRing, Building2, ChevronRight, Clock, FilePlus2, FileText, Search } from "lucide-react";
import { cacheReferrals, useSession } from "@/components/useSession";
import { Alert, DashboardContentSkeleton, PageLoading, UrgencyBadge, formatDateTime } from "@/components/ui";
import ReferralCharts from "@/components/ReferralCharts";
import type { ReferralFullView } from "@/lib/db";

interface HospitalData {
  incomingReferrals: ReferralFullView[];
  outgoingReferrals: ReferralFullView[];
}

const dashboardHospitalCache = new Map<string, HospitalData>();
let dashboardAdminCache: ReferralFullView[] | null = null;

export default function DashboardPage() {
  const { user } = useSession(true);
  const [hospitalData, setHospitalData] = useState<HospitalData | null>(() =>
    user && user.role !== "NETWORK_ADMIN" ? dashboardHospitalCache.get(user.hospital_id) ?? null : null
  );
  const [allReferrals, setAllReferrals] = useState<ReferralFullView[] | null>(() =>
    user?.role === "NETWORK_ADMIN" ? dashboardAdminCache : null
  );
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"INCOMING" | "OUTGOING">("INCOMING");
  const [query, setQuery] = useState("");
  const [urgency, setUrgency] = useState("ALL");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/referrals", { cache: "no-store" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to load referrals.");
      const data = await res.json();
      if (data.role === "NETWORK_ADMIN") {
        const list: ReferralFullView[] = data.allReferrals ?? [];
        dashboardAdminCache = list;
        cacheReferrals(list);
        setAllReferrals(list);
      } else {
        const nextData: HospitalData = {
          incomingReferrals: data.incomingReferrals ?? [],
          outgoingReferrals: data.outgoingReferrals ?? [],
        };
        if (user?.hospital_id) {
          dashboardHospitalCache.set(user.hospital_id, nextData);
        }
        cacheReferrals([...nextData.incomingReferrals, ...nextData.outgoingReferrals]);
        setHospitalData(nextData);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load referrals.");
    }
  }, [user?.hospital_id]);

  useEffect(() => {
    if (!user) return;
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [user, load]);

  if (!user) return <PageLoading />;

  if (user.role === "NETWORK_ADMIN") {
    const adminQuery = query.trim().toLowerCase();
    const filteredAdmin = (allReferrals ?? []).filter(
      (r) =>
        (urgency === "ALL" || r.urgency === urgency) &&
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
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Network Overview</h1>
          <Link
            href="/admin"
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition"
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
                icon={<ArrowDownLeft className="w-4 h-4 text-teal-600 dark:text-teal-400" />}
                accent="bg-teal-500/10"
              />
              <Stat
                label="Emergency & Urgent"
                value={allReferrals.filter((r) => r.urgency !== "ROUTINE").length}
                icon={<BellRing className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
                accent="bg-rose-500/10"
              />
              <Stat
                label="Notifications Delivered"
                value={`${allReferrals.filter((r) => r.notification_delivered).length}/${allReferrals.length}`}
                icon={<ArrowUpRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                accent="bg-emerald-500/10"
              />
              <Stat
                label="Escalation Exceptions"
                value={allReferrals.filter((r) => !!r.escalation_exception_reason).length}
                icon={<FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
                accent="bg-amber-500/10"
              />
            </div>

            <ReferralCharts incoming={allReferrals} outgoing={allReferrals} />

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 sm:items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  All Network Referrals ({filteredAdmin.length})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search patient, reference, hospital…"
                      aria-label="Search referrals"
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-teal-600 outline-none w-56"
                    />
                  </div>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    aria-label="Filter by urgency"
                    className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="ALL">All urgencies</option>
                    <option value="EMERGENCY">Emergency</option>
                    <option value="URGENT">Urgent</option>
                    <option value="ROUTINE">Routine</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300 text-left border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3.5">Reference</th>
                      <th className="px-4 py-3.5">Patient</th>
                      <th className="px-4 py-3.5">Urgency</th>
                      <th className="px-4 py-3.5">Referring Hospital</th>
                      <th className="px-4 py-3.5">Designated Hospital → Department</th>
                      <th className="px-4 py-3.5">Submitted</th>
                      <th className="px-4 py-3.5">Notification</th>
                      <th className="px-4 py-3.5 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredAdmin.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500">No matching referrals found.</td>
                      </tr>
                    )}
                    {filteredAdmin.map((r) => (
                      <tr key={r.referral_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                        <td className="px-4 py-3 font-mono text-xs font-semibold">{r.referral_id}</td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">{r.patient_name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {r.patient_age}y · {r.patient_gender}{r.patient_mrn ? ` · ${r.patient_mrn}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3"><UrgencyBadge urgency={r.urgency} /></td>
                        <td className="px-4 py-3 text-xs font-medium">{r.referring_hospital_name}</td>
                        <td className="px-4 py-3 text-xs">
                          <span className="font-medium">{r.receiving_hospital_name}</span> → {r.destination_department_name}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{formatDateTime(r.referral_date)}</td>
                        <td className="px-4 py-3 text-xs">
                          {r.notification_delivered ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-medium">Delivered</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-medium">Failed</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/referrals/${encodeURIComponent(r.referral_id)}`}
                            prefetch={true}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition"
                          >
                            Open <ChevronRight className="w-3.5 h-3.5" />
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
  const list = tab === "INCOMING" ? incoming : outgoing;
  const q = query.trim().toLowerCase();
  const filtered = list.filter(
    (r) =>
      (urgency === "ALL" || r.urgency === urgency) &&
      (!q ||
        [r.referral_id, r.patient_name, r.referring_hospital_name, r.receiving_hospital_name, r.destination_department_name, r.presenting_condition]
          .join(" ")
          .toLowerCase()
          .includes(q))
  );
  const failedOutgoing = outgoing.filter((r) => !r.notification_delivered);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-2.5 py-0.5 text-xs font-mono font-semibold bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30 rounded-md">
              {user.hospital_id}
            </span>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{user.hospital_name}</h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {user.hospital_location} · In-Charge: <strong className="text-slate-700 dark:text-slate-200">{user.incharge}</strong>
          </p>
        </div>
        <Link
          href="/referrals/new"
          className="self-start md:self-auto px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-xs transition flex items-center gap-2"
        >
          <FilePlus2 className="w-4 h-4" /> New Patient Referral
        </Link>
      </div>

      {error && <Alert tone="error" title="Could not refresh referrals">{error}</Alert>}

      {failedOutgoing.length > 0 && (
        <Alert tone="warning" title={`${failedOutgoing.length} referral(s) saved without notification delivery`}>
          Open any outgoing referral marked &quot;Notification failed&quot; to retry delivery, or contact the receiving hospital directly.
        </Alert>
      )}

      {!hospitalData ? (
        <DashboardContentSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="Incoming for Admission" value={incoming.length} icon={<ArrowDownLeft className="w-4 h-4 text-teal-600 dark:text-teal-400" />} accent="bg-teal-500/10" />
            <Stat
              label="High-Priority Incoming"
              value={incoming.filter((r) => r.urgency !== "ROUTINE").length}
              icon={<BellRing className="w-4 h-4 text-rose-600 dark:text-rose-400" />}
              accent="bg-rose-500/10"
            />
            <Stat label="Outgoing Submitted" value={outgoing.length} icon={<ArrowUpRight className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />} accent="bg-indigo-500/10" />
            <Stat
              label="Outgoing Notified"
              value={`${outgoing.length - failedOutgoing.length}/${outgoing.length}`}
              icon={<BellRing className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
              accent="bg-emerald-500/10"
            />
          </div>

          <ReferralCharts incoming={incoming} outgoing={outgoing} />

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="flex gap-2">
                <TabButton active={tab === "INCOMING"} onClick={() => setTab("INCOMING")}>
                  <ArrowDownLeft className="w-4 h-4" /> Incoming ({incoming.length})
                </TabButton>
                <TabButton active={tab === "OUTGOING"} onClick={() => setTab("OUTGOING")}>
                  <ArrowUpRight className="w-4 h-4" /> Outgoing ({outgoing.length})
                </TabButton>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search reference, patient, department…"
                    aria-label="Search referrals"
                    className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-64 outline-none focus:border-teal-600"
                  />
                </div>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value)}
                  aria-label="Filter by urgency"
                  className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-teal-600"
                >
                  <option value="ALL">All urgency levels</option>
                  <option value="EMERGENCY">Emergency</option>
                  <option value="URGENT">Urgent</option>
                  <option value="ROUTINE">Routine</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              {list.length === 0
                ? tab === "INCOMING"
                  ? "No referrals have been directed to your hospital yet."
                  : "Your hospital has not submitted any referrals yet."
                : "No referrals match your search."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((r) => {
              const isIncoming = tab === "INCOMING";
              return (
                <li key={r.referral_id}>
                  <Link
                    href={`/referrals/${r.referral_id}`}
                    prefetch={true}
                    className="flex items-center justify-between gap-4 p-5 hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-800 text-teal-300">{r.referral_id}</span>
                        <UrgencyBadge urgency={r.urgency} />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{r.patient_name}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {r.patient_age}y · {r.patient_gender}
                        </span>
                        {!isIncoming && !r.notification_delivered && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30 rounded-full">
                            Notification failed
                          </span>
                        )}
                        {r.escalation_exception_reason && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 rounded-full">
                            Escalation recorded
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-2 line-clamp-2">{r.presenting_condition}</p>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-2">
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" />
                          {isIncoming
                            ? `From ${r.referring_hospital_name}`
                            : `To ${r.receiving_hospital_name} → ${r.destination_department_name}`}
                        </span>
                        {isIncoming && <span className="font-medium text-teal-700 dark:text-teal-400">Department: {r.destination_department_name}</span>}
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatDateTime(r.referral_date)}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 shrink-0 transition" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, icon, accent }: { label: string; value: React.ReactNode; icon: React.ReactNode; accent: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
        <span>{label}</span>
        <span className={`p-2 rounded-xl ${accent}`}>{icon}</span>
      </div>
      <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">{value}</div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition ${
        active
          ? "bg-teal-600 text-white shadow-xs"
          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

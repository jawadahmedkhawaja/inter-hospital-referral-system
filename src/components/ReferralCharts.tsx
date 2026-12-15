"use client";

import React from "react";
import Link from "next/link";

interface ChartReferralItem {
  urgency: "ROUTINE" | "URGENT" | "EMERGENCY";
  destination_department_name: string;
  notification_delivered: number;
  status?: "PENDING" | "ACCEPTED" | "REJECTED";
}

interface ReferralChartsProps {
  incoming: ChartReferralItem[];
  outgoing: ChartReferralItem[];
  unified?: boolean;
}

export default function ReferralCharts({ incoming, outgoing, unified = false }: ReferralChartsProps) {
  const urgencies = ["EMERGENCY", "URGENT", "ROUTINE"] as const;
  const urgencyColors: Record<string, { bar: string; outBar: string; label: string }> = {
    EMERGENCY: { bar: "bg-rose-500", outBar: "bg-rose-300 dark:bg-rose-800", label: "Emergency" },
    URGENT: { bar: "bg-amber-500", outBar: "bg-amber-300 dark:bg-amber-800", label: "Urgent" },
    ROUTINE: { bar: "bg-sky-500", outBar: "bg-sky-300 dark:bg-sky-800", label: "Routine" },
  };

  const allItems = unified ? [...incoming, ...outgoing] : incoming;

  const urgencyCounts = urgencies.map((u) => ({
    key: u,
    totalCount: allItems.filter((r) => r.urgency === u).length,
    inCount: incoming.filter((r) => r.urgency === u).length,
    outCount: outgoing.filter((r) => r.urgency === u).length,
  }));
  const maxUrgency = Math.max(
    1,
    ...(unified ? urgencyCounts.map((c) => c.totalCount) : urgencyCounts.flatMap((c) => [c.inCount, c.outCount]))
  );

  const deptMap = new Map<string, number>();
  for (const r of allItems) {
    deptMap.set(r.destination_department_name, (deptMap.get(r.destination_department_name) ?? 0) + 1);
  }
  const deptStats = Array.from(deptMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxDept = Math.max(1, ...deptStats.map(([, c]) => c));

  // Response / delivery donut stats
  const totalRecords = unified ? allItems.length : outgoing.length;
  const primaryCount = unified
    ? allItems.filter((r) => r.status === "ACCEPTED").length
    : outgoing.filter((r) => r.notification_delivered === 1).length;
  const rejectedCount = unified ? allItems.filter((r) => r.status === "REJECTED").length : 0;
  const pendingCount = unified ? allItems.filter((r) => (r.status ?? "PENDING") === "PENDING").length : totalRecords - primaryCount;

  const donutPct = totalRecords === 0 ? 100 : Math.round((primaryCount / totalRecords) * 100);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (donutPct / 100) * circumference;

  const cardClass = unified
    ? "bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 flex flex-col justify-between"
    : "bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between";

  return (
    <div className={unified ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 lg:grid-cols-3 gap-5"}>
      <div className={cardClass}>
        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Referrals by Urgency</h3>

        <div className="mt-4 flex items-end justify-around gap-4 h-36 pt-4 border-b border-slate-200/70 dark:border-slate-800 pb-3">
          {urgencyCounts.map(({ key, totalCount, inCount, outCount }) => {
            const c = urgencyColors[key];
            if (unified) {
              const h = Math.round((totalCount / maxUrgency) * 100);
              return (
                <Link
                  key={key}
                  href={referralsHref({ urgency: key })}
                  aria-label={`View ${c.label.toLowerCase()} referrals`}
                  className="flex flex-col items-center gap-2 flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-teal-600 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition"
                >
                  <div className="flex flex-col items-center justify-end gap-1 h-24 w-10">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{totalCount}</span>
                    <div
                      className={`w-full rounded-t-lg transition-all ${c.bar}`}
                      style={{ height: `${Math.max(totalCount > 0 ? 12 : 4, h * 0.8)}px` }}
                    />
                  </div>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{c.label}</span>
                </Link>
              );
            }

            const inH = Math.round((inCount / maxUrgency) * 100);
            const outH = Math.round((outCount / maxUrgency) * 100);
            return (
              <Link
                key={key}
                href={referralsHref({ urgency: key })}
                aria-label={`View ${c.label.toLowerCase()} referrals`}
                className="flex flex-col items-center gap-2 flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-teal-600 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition"
              >
                <div className="flex items-end gap-2 h-24 w-full justify-center">
                  <div className="flex flex-col items-center gap-1 w-7">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{inCount}</span>
                    <div
                      className={`w-full rounded-t-md transition-all ${c.bar}`}
                      style={{ height: `${Math.max(inCount > 0 ? 12 : 4, inH * 0.8)}px` }}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1 w-7">
                    <span className="text-sm font-bold text-slate-400">{outCount}</span>
                    <div
                      className={`w-full rounded-t-md transition-all ${c.outBar}`}
                      style={{ height: `${Math.max(outCount > 0 ? 12 : 4, outH * 0.8)}px` }}
                    />
                  </div>
                </div>
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{c.label}</span>
              </Link>
            );
          })}
        </div>

        {!unified && (
          <div className="mt-4 flex items-center justify-center gap-5 text-sm text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-xs bg-slate-700 dark:bg-slate-200 inline-block" /> Incoming
            </span>
            <span className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-xs bg-slate-300 dark:bg-slate-600 inline-block" /> Outgoing
            </span>
          </div>
        )}
      </div>

      <div className={cardClass}>
        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          {unified ? "Referrals by Department" : "Incoming by Department"}
        </h3>

        <div className="mt-4 space-y-3 flex-1 flex flex-col justify-center">
          {deptStats.length === 0 ? (
            <div className="text-sm text-slate-400 text-center py-6">No department records yet.</div>
          ) : (
            deptStats.map(([dept, count]) => {
              const pct = Math.round((count / maxDept) * 100);
              return (
                <Link
                  key={dept}
                  href={referralsHref({ department: dept })}
                  className="block space-y-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-teal-600 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition"
                >
                  <div className="flex items-center justify-between text-sm sm:text-base">
                    <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-2">{dept}</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{count}</span>
                  </div>
                  <div className="w-full h-3 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 dark:bg-teal-500 rounded-full transition-all"
                      style={{ width: `${Math.max(10, pct)}%` }}
                    />
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>

      <div className={cardClass}>
        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          {unified ? "Referral Approval Rate" : "Notification Delivery Rate"}
        </h3>

        <div className="mt-4 flex items-center justify-center gap-5 flex-1">
          <div className="relative w-26 h-26 flex items-center justify-center shrink-0">
            <Link
              href={referralsHref(unified ? { status: "ACCEPTED" } : { notification: "DELIVERED" })}
              aria-label={unified ? "View accepted referrals" : "View referrals with delivered notifications"}
              className="rounded-full focus-visible:outline-2 focus-visible:outline-teal-600"
            >
            <svg className="w-26 h-26 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth="10"
              />
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#0d9488"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            </Link>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">{donutPct}%</span>
            </div>
          </div>

          {unified ? (
            <div className="space-y-2 text-sm sm:text-base">
              <Link href={referralsHref({ status: "ACCEPTED" })} className="flex items-center gap-2 hover:underline">
                <span className="w-3 h-3 rounded-full bg-teal-600 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300">Accepted:</span>
                <span className="font-bold text-slate-900 dark:text-white">{primaryCount}</span>
              </Link>
              <Link href={referralsHref({ status: "PENDING" })} className="flex items-center gap-2 hover:underline">
                <span className="w-3 h-3 rounded-full bg-amber-500 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300">Pending:</span>
                <span className="font-bold text-slate-900 dark:text-white">{pendingCount}</span>
              </Link>
              <Link href={referralsHref({ status: "REJECTED" })} className="flex items-center gap-2 hover:underline">
                <span className="w-3 h-3 rounded-full bg-rose-500 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300">Rejected:</span>
                <span className="font-bold text-slate-900 dark:text-white">{rejectedCount}</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5 text-sm sm:text-base">
              <Link href={referralsHref({ notification: "DELIVERED" })} className="flex items-center gap-2 hover:underline">
                <span className="w-3 h-3 rounded-full bg-teal-600 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300">Delivered:</span>
                <span className="font-bold text-slate-900 dark:text-white">{primaryCount}</span>
              </Link>
              <Link href={referralsHref({ notification: "FAILED" })} className="flex items-center gap-2 hover:underline">
                <span className="w-3 h-3 rounded-full bg-rose-500 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300">Failed:</span>
                <span className="font-bold text-slate-900 dark:text-white">{pendingCount}</span>
              </Link>
              <div className="text-sm text-slate-500 dark:text-slate-400 pt-1">
                Total referrals: {totalRecords}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function referralsHref(filters: Record<string, string>) {
  const params = new URLSearchParams({ scope: "all", ...filters });
  return `/referrals?${params.toString()}`;
}

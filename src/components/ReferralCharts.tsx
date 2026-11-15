"use client";

import React from "react";

interface ChartReferralItem {
  urgency: "ROUTINE" | "URGENT" | "EMERGENCY";
  destination_department_name: string;
  notification_delivered: number;
}

interface ReferralChartsProps {
  incoming: ChartReferralItem[];
  outgoing: ChartReferralItem[];
}

export default function ReferralCharts({ incoming, outgoing }: ReferralChartsProps) {
  const urgencies = ["EMERGENCY", "URGENT", "ROUTINE"] as const;
  const urgencyColors: Record<string, { inBar: string; outBar: string; label: string }> = {
    EMERGENCY: { inBar: "bg-rose-500", outBar: "bg-rose-300 dark:bg-rose-800", label: "Emergency" },
    URGENT: { inBar: "bg-amber-500", outBar: "bg-amber-300 dark:bg-amber-800", label: "Urgent" },
    ROUTINE: { inBar: "bg-sky-500", outBar: "bg-sky-300 dark:bg-sky-800", label: "Routine" },
  };

  const urgencyCounts = urgencies.map((u) => ({
    key: u,
    inCount: incoming.filter((r) => r.urgency === u).length,
    outCount: outgoing.filter((r) => r.urgency === u).length,
  }));
  const maxUrgency = Math.max(1, ...urgencyCounts.flatMap((c) => [c.inCount, c.outCount]));

  const deptMap = new Map<string, number>();
  for (const r of incoming) {
    deptMap.set(r.destination_department_name, (deptMap.get(r.destination_department_name) ?? 0) + 1);
  }
  const deptStats = Array.from(deptMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxDept = Math.max(1, ...deptStats.map(([, c]) => c));

  const totalOut = outgoing.length;
  const deliveredOut = outgoing.filter((r) => r.notification_delivered === 1).length;
  const failedOut = totalOut - deliveredOut;
  const deliveryPct = totalOut === 0 ? 100 : Math.round((deliveredOut / totalOut) * 100);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (deliveryPct / 100) * circumference;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Referrals by Urgency</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Incoming vs. outgoing clinical priority</p>
        </div>

        <div className="mt-5 flex items-end justify-around gap-4 h-36 pt-4 border-b border-slate-100 dark:border-slate-800 pb-2">
          {urgencyCounts.map(({ key, inCount, outCount }) => {
            const c = urgencyColors[key];
            const inH = Math.round((inCount / maxUrgency) * 100);
            const outH = Math.round((outCount / maxUrgency) * 100);
            return (
              <div key={key} className="flex flex-col items-center gap-1.5 flex-1">
                <div className="flex items-end gap-1.5 h-24 w-full justify-center">
                  <div className="flex flex-col items-center gap-1 w-6">
                    <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200">{inCount}</span>
                    <div
                      className={`w-full rounded-t-md transition-all ${c.inBar}`}
                      style={{ height: `${Math.max(inCount > 0 ? 12 : 4, inH * 0.8)}px` }}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1 w-6">
                    <span className="text-[10px] font-semibold text-slate-400">{outCount}</span>
                    <div
                      className={`w-full rounded-t-md transition-all ${c.outBar}`}
                      style={{ height: `${Math.max(outCount > 0 ? 12 : 4, outH * 0.8)}px` }}
                    />
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{c.label}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-700 dark:bg-slate-200 inline-block" /> Incoming
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-600 inline-block" /> Outgoing
          </span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Incoming by Department</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Destination departments preparing admissions</p>
        </div>

        <div className="mt-4 space-y-3 flex-1 flex flex-col justify-center">
          {deptStats.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-6">No incoming referrals yet.</div>
          ) : (
            deptStats.map(([dept, count]) => {
              const pct = Math.round((count / maxDept) * 100);
              return (
                <div key={dept} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300 truncate pr-2">{dept}</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{count}</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 dark:bg-teal-500 rounded-full transition-all"
                      style={{ width: `${Math.max(10, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Notification Delivery Rate</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Outgoing referral alert reliability</p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-6 flex-1">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="currentColor"
                className="text-slate-100 dark:text-slate-800"
                strokeWidth="10"
              />
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke={failedOut > 0 ? "#f59e0b" : "#0d9488"}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-bold text-slate-900 dark:text-white">{deliveryPct}%</span>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
              <span className="text-slate-600 dark:text-slate-400">Delivered:</span>
              <span className="font-bold text-slate-900 dark:text-white">{deliveredOut}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="text-slate-600 dark:text-slate-400">Failed:</span>
              <span className="font-bold text-slate-900 dark:text-white">{failedOut}</span>
            </div>
            <div className="text-[11px] text-slate-400 pt-1">
              Total outgoing: {totalOut}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

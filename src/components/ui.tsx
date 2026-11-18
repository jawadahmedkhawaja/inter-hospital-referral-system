import React from "react";
import { AlertTriangle, Building2, CheckCircle2, Info, XCircle } from "lucide-react";

export function HospitalLogo({
  src,
  name,
  className = "w-12 h-12 rounded-xl",
}: {
  src?: string | null;
  name: string;
  className?: string;
}) {
  if (src) {
    return (
      <img
        src={src}
        alt={`${name} logo`}
        className={`object-cover object-center shrink-0 border border-slate-200 dark:border-slate-700 shadow-xs bg-slate-100 dark:bg-slate-800 ${className}`}
      />
    );
  }
  return (
    <div
      className={`shrink-0 flex items-center justify-center bg-teal-600/10 text-teal-700 dark:text-teal-300 border border-teal-500/30 ${className}`}
      aria-hidden="true"
    >
      <Building2 className="w-1/2 h-1/2" />
    </div>
  );
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const styles: Record<string, string> = {
    EMERGENCY: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30",
    URGENT: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30",
    ROUTINE: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30",
  };
  return (
    <span className={`px-3 py-1 text-xs font-semibold tracking-wide rounded-full border ${styles[urgency] ?? styles.ROUTINE}`}>
      {urgency}
    </span>
  );
}

export function StatusBadge({ status }: { status?: string | null }) {
  const val = status ?? "PENDING";
  const config: Record<string, { label: string; style: string }> = {
    ACCEPTED: {
      label: "Accepted",
      style: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
    },
    REJECTED: {
      label: "Rejected",
      style: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35",
    },
    PENDING: {
      label: "Pending Acceptance",
      style: "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/35",
    },
  };
  const c = config[val] ?? config.PENDING;
  return (
    <span className={`px-3 py-1 text-xs font-semibold tracking-wide rounded-full border ${c.style}`}>
      {c.label}
    </span>
  );
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

type AlertTone = "success" | "error" | "warning" | "info";

const ALERT_STYLES: Record<AlertTone, { box: string; icon: React.ReactNode }> = {
  success: {
    box: "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100",
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />,
  },
  error: {
    box: "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-950 dark:text-rose-100",
    icon: <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />,
  },
  warning: {
    box: "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100",
    icon: <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />,
  },
  info: {
    box: "bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-950 dark:text-sky-100",
    icon: <Info className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />,
  },
};

export function Alert({
  tone,
  title,
  children,
  className = "",
}: {
  tone: AlertTone;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const s = ALERT_STYLES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-3 rounded-2xl border p-4 text-sm shadow-xs ${s.box} ${className}`}>
      {s.icon}
      <div className="space-y-1">
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className="text-[13px] leading-relaxed">{children}</div>}
      </div>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800/80 ${className}`} />;
}

export function DashboardContentSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start" aria-busy="true" aria-label="Loading dashboard data">
      <div className="md:col-span-5 bg-white/92 dark:bg-slate-900/92 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <Skeleton className="h-6 w-32" />
        </div>
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-14" />
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <Skeleton className="h-5 w-40" />
            <div className="flex items-end justify-around gap-4 h-36 pt-4">
              <Skeleton className="h-24 w-10 rounded-t-md" />
              <Skeleton className="h-16 w-10 rounded-t-md" />
              <Skeleton className="h-20 w-10 rounded-t-md" />
            </div>
          </div>
        </div>
      </div>

      <div className="md:col-span-7 bg-white/92 dark:bg-slate-900/92 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex gap-2.5">
            <Skeleton className="h-10 w-36 rounded-xl" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
          <div className="flex gap-2.5">
            <Skeleton className="h-10 flex-1 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-6 w-36 rounded-lg" />
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-5 w-28 rounded-full" />
              </div>
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-full" />
              <div className="flex gap-4">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6" aria-busy="true" aria-label={label}>
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-5 w-20 rounded-md" />
            <Skeleton className="h-6 w-56" />
          </div>
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-44 rounded-xl" />
      </div>
      <DashboardContentSkeleton />
    </div>
  );
}

export function ReferralDetailSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5" aria-busy="true" aria-label="Loading referral details">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-40 rounded-xl" />
      </div>
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <Skeleton className="h-3.5 w-48" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <Skeleton className="h-3.5 w-64" />
        </div>
        <div className="grid md:grid-cols-2 gap-px bg-slate-200 dark:bg-slate-800">
          {[0, 1].map((i) => (
            <div key={i} className="p-6 bg-white dark:bg-slate-900 space-y-3">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-4 w-36" />
            </div>
          ))}
        </div>
        <div className="p-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <Skeleton className="h-3.5 w-24" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </div>
        </div>
        {[0, 1].map((section) => (
          <div key={section} className="p-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <Skeleton className="h-3.5 w-44" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-12 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReferralFormSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6" aria-busy="true" aria-label="Loading referral form">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-72" />
      </div>
      {[0, 1, 2, 3].map((s) => (
        <div key={s} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <Skeleton className="h-4 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminContentSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading hospital and audit records">
      {[0, 1, 2].map((i) => (
        <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-md" />
                <Skeleton className="h-5 w-48" />
              </div>
              <Skeleton className="h-3.5 w-64" />
            </div>
            <Skeleton className="h-8 w-28 rounded-xl" />
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Skeleton className="h-6 w-28 rounded-md" />
            <Skeleton className="h-6 w-32 rounded-md" />
            <Skeleton className="h-6 w-24 rounded-md" />
            <Skeleton className="h-6 w-36 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

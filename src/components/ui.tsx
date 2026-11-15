import React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const styles: Record<string, string> = {
    EMERGENCY: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30",
    URGENT: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30",
    ROUTINE: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30",
  };
  return (
    <span className={`px-2.5 py-0.5 text-[11px] font-semibold tracking-wide rounded-full border ${styles[urgency] ?? styles.ROUTINE}`}>
      {urgency}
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

export function PageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-20 flex flex-col items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400">
      <div className="w-7 h-7 rounded-full border-2 border-teal-600 border-t-transparent animate-spin" />
      <span>{label}</span>
    </div>
  );
}

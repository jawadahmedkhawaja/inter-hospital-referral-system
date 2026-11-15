"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Lock, Printer, ShieldAlert } from "lucide-react";
import { cacheReferrals, getCachedReferral, useSession } from "@/components/useSession";
import { Alert, ReferralDetailSkeleton, UrgencyBadge, formatDateTime } from "@/components/ui";
import type { ReferralFullView } from "@/lib/db";

export default function ReferralDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession(true);
  const cached = getCachedReferral(id);
  const [referral, setReferral] = useState<ReferralFullView | null>(() => cached);
  const [viewer, setViewer] = useState<"RECEIVING" | "REFERRING" | "ADMIN" | null>(() => {
    if (!cached || !user) return null;
    if (user.role === "NETWORK_ADMIN") return "ADMIN";
    return cached.receiving_hospital_id === user.hospital_id ? "RECEIVING" : "REFERRING";
  });
  const [denied, setDenied] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [escalationOpen, setEscalationOpen] = useState(false);
  const [escalationReason, setEscalationReason] = useState("");
  const [escalationError, setEscalationError] = useState<string | null>(null);
  const [savingEscalation, setSavingEscalation] = useState(false);
  const [printedAt, setPrintedAt] = useState<string>(() => new Date().toISOString());

  const handlePrint = () => {
    setPrintedAt(new Date().toISOString());
    setTimeout(() => window.print(), 20);
  };

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/referrals/${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.status === 401) return;
      const data = await res.json();
      if (res.status === 403) {
        setDenied(data.error);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Failed to load referral.");
      cacheReferrals([data.referral]);
      setReferral(data.referral);
      setViewer(data.viewer);
    } catch (e) {
      if (!getCachedReferral(id)) {
        setLoadError(e instanceof Error ? e.message : "Failed to load referral.");
      }
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return <ReferralDetailSkeleton />;

  if (denied) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="w-10 h-10 text-rose-600 mx-auto" />
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">Access Denied</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{denied}</p>
        <Link href="/" className="inline-block px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <Alert tone="error" title="Could not load referral">{loadError}</Alert>
      </div>
    );
  }

  if (!referral) return <ReferralDetailSkeleton />;

  const isReceiving = viewer === "RECEIVING";
  const isReferring = viewer === "REFERRING";

  const retryNotification = async () => {
    setRetrying(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/referrals/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RETRY_NOTIFICATION" }),
      });
      const data = await res.json();
      if (data.notification?.delivered) {
        setNotice({ tone: "success", text: "The receiving hospital has now been notified." });
        const updated = { ...referral, notification_delivered: 1 };
        cacheReferrals([updated]);
        setReferral(updated);
      } else {
        setNotice({ tone: "error", text: data.notification?.errorMessage ?? data.error ?? "Notification failed again." });
      }
    } catch {
      setNotice({ tone: "error", text: "No response from the server. Refresh to check notification status." });
    } finally {
      setRetrying(false);
    }
  };

  const saveEscalation = async () => {
    setEscalationError(null);
    if (escalationReason.trim().length < 20) {
      setEscalationError("Describe the clinical justification in at least 20 characters.");
      return;
    }
    setSavingEscalation(true);
    try {
      const res = await fetch(`/api/referrals/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RECORD_ESCALATION", escalation_reason: escalationReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEscalationError(data.error ?? "Could not record the exception.");
        return;
      }
      const updated = {
        ...referral,
        escalation_exception_reason: data.escalation_exception_reason,
        escalation_recorded_by: data.escalation_recorded_by,
        escalation_recorded_at: data.escalation_recorded_at,
      };
      cacheReferrals([updated]);
      setReferral(updated);
      setEscalationOpen(false);
      setNotice({ tone: "success", text: "Escalation exception recorded." });
    } catch {
      setEscalationError("No response from the server.");
    } finally {
      setSavingEscalation(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="no-print flex items-center justify-between gap-3">
        <Link href="/" prefetch={true} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
        </Link>
        <button
          type="button"
          onClick={handlePrint}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> Print {isReceiving ? "Admission Sheet" : "Referral"}
        </button>
      </div>

      {notice && <Alert tone={notice.tone} className="no-print">{notice.text}</Alert>}

      {isReferring && !referral.notification_delivered && (
        <Alert tone="error" title="Receiving hospital not notified" className="no-print">
          <p>The referral is saved, but notification delivery failed. Retry now, or contact {referral.receiving_hospital_name} directly.</p>
          <button
            type="button"
            onClick={retryNotification}
            disabled={retrying}
            className="mt-3 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
          >
            {retrying ? "Retrying…" : "Retry notification"}
          </button>
        </Alert>
      )}

      <article className="print-container bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {isReceiving
              ? "Incoming Referral — Admission Preparation Sheet"
              : isReferring
                ? "Outgoing Referral Record"
                : "Patient Referral Record"}
          </div>
          <div className="flex items-center gap-3 flex-wrap mt-2">
            <h1 className="font-mono text-xl font-bold text-slate-900 dark:text-white">{referral.referral_id}</h1>
            <UrgencyBadge urgency={referral.urgency} />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Submitted {formatDateTime(referral.referral_date)} by {referral.submitted_by_incharge}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-px bg-slate-200 dark:bg-slate-800">
          <Panel title="Referring Hospital">
            <Field label="Hospital" value={referral.referring_hospital_name} />
            <Field label="Location" value={referral.referring_hospital_location} />
            <Field label="In-Charge" value={referral.referring_incharge} />
          </Panel>
          <Panel title="Designated Receiving Hospital" highlight>
            <Field label="Hospital" value={referral.receiving_hospital_name} />
            <Field label="Destination Department" value={referral.destination_department_name} />
            <Field label="In-Charge" value={referral.receiving_incharge} />
          </Panel>
        </div>

        <Panel title="Patient">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="Name" value={referral.patient_name} />
            <Field label="Age / Gender" value={`${referral.patient_age} y · ${referral.patient_gender}`} />
            <Field label="Contact" value={referral.patient_contact} />
            <Field label="National ID / MRN" value={referral.patient_mrn || "—"} />
          </div>
        </Panel>

        <Panel title="Clinical Presentation">
          <Field label="Presenting Condition" value={referral.presenting_condition} block />
          <Field label="Reason for Referral" value={referral.referral_reason} block />
          <Field label="Vital Signs & Examination" value={referral.clinical_details} block />
        </Panel>

        <Panel title="Treatment Provided Before Referral">
          <Field label="Investigations" value={referral.investigations_done} block />
          <Field label="Medications Administered" value={referral.medications_given} block />
          <Field label="Procedures / Interventions" value={referral.procedures_performed} block />
          <Field label="Clinical Notes & Handover" value={referral.clinical_notes} block />
        </Panel>


        {referral.escalation_exception_reason && (
          <div className="no-print p-6 border-t border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4" /> Escalation Exception
            </div>
            <p className="text-sm text-amber-900 dark:text-amber-100 mt-2 whitespace-pre-wrap">{referral.escalation_exception_reason}</p>
            <p className="text-xs text-amber-800 dark:text-amber-300 mt-2">
              Recorded by {referral.escalation_recorded_by ?? "receiving hospital"} · {formatDateTime(referral.escalation_recorded_at)}
            </p>
          </div>
        )}
      </article>

      {isReceiving && !referral.escalation_exception_reason && (
        <div className="no-print bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Clinical Escalation</h2>
            {!escalationOpen && (
              <button
                type="button"
                onClick={() => setEscalationOpen(true)}
                className="px-4 py-2 rounded-xl border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-xs font-semibold cursor-pointer"
              >
                Record Escalation
              </button>
            )}
          </div>
          {escalationOpen && (
            <div className="mt-4 space-y-3">
              <label htmlFor="escalation" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Clinical Justification <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="escalation"
                rows={4}
                maxLength={2000}
                value={escalationReason}
                onChange={(e) => setEscalationReason(e.target.value)}
                placeholder="Document the clinical reason for escalation…"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:border-teal-600 outline-none"
              />
              {escalationError && <p className="text-xs text-rose-600 font-medium">{escalationError}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={saveEscalation}
                  disabled={savingEscalation}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {savingEscalation ? "Saving…" : "Save Exception"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEscalationOpen(false);
                    setEscalationError(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Panel({ title, children, highlight = false }: { title: string; children: React.ReactNode; highlight?: boolean }) {
  return (
    <section
      className={`p-6 space-y-3 ${
        highlight ? "bg-teal-50/70 dark:bg-teal-950/30" : "bg-white dark:bg-slate-900"
      } border-t border-slate-200 dark:border-slate-800 first:border-t-0`}
    >
      <h2 className={`text-xs font-bold uppercase tracking-wide ${highlight ? "text-teal-800 dark:text-teal-300" : "text-slate-500 dark:text-slate-400"}`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, value, block = false }: { label: string; value: string; block?: boolean }) {
  return (
    <div>
      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`text-sm text-slate-900 dark:text-slate-100 ${block ? "whitespace-pre-wrap leading-relaxed" : ""}`}>{value}</div>
    </div>
  );
}

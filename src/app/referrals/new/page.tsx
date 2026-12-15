"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Send } from "lucide-react";
import { useSession } from "@/components/useSession";
import { Alert, HospitalLogo, ReferralFormSkeleton, formatDateTime } from "@/components/ui";
import { TEXT_RULES, validateReferralInput, type ReferralField, type ValidationIssue } from "@/lib/validation";

interface ReceivingOption {
  hospital_id: string;
  hospital_name: string;
  hospital_location: string;
  departments: Array<{ dept_id: string; dept_name: string }>;
}

interface SubmitResult {
  referralId: string;
  referralDate: string;
  receivingHospitalName: string;
  destinationDepartmentName: string;
  notification: { delivered: boolean; errorMessage?: string };
}

type FormState = Record<ReferralField, string>;

const EMPTY: FormState = {
  patient_name: "",
  age: "",
  gender: "",
  contact_number: "",
  national_id_or_mrn: "",
  receiving_hospital_id: "",
  destination_department_id: "",
  urgency: "",
  presenting_condition: "",
  referral_reason: "",
  clinical_details: "",
  investigations_done: "",
  medications_given: "",
  procedures_performed: "",
  clinical_notes: "",
};

const inputClass = (hasError: boolean) =>
  `w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:ring-2 transition ${
    hasError
      ? "border-rose-400 focus:ring-rose-500/20"
      : "border-slate-300 dark:border-slate-700 focus:border-teal-600 focus:ring-teal-500/20"
  }`;

export default function NewReferralPage() {
  const router = useRouter();
  const { user } = useSession(true);
  const [options, setOptions] = useState<ReceivingOption[] | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<ReferralField, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<ReferralField, boolean>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (user.role !== "HOSPITAL_INCHARGE") {
      router.replace("/");
      return;
    }
    fetch("/api/referrals", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setOptions(d.receivingOptions ?? []))
      .catch(() => setFormError("Could not load receiving hospitals. Refresh the page to try again."));
  }, [user, router]);

  const departments = useMemo(
    () => options?.find((h) => h.hospital_id === form.receiving_hospital_id)?.departments ?? [],
    [options, form.receiving_hospital_id]
  );

  if (!user || user.role !== "HOSPITAL_INCHARGE" || !options) return <ReferralFormSkeleton />;

  const fieldError = (field: ReferralField, values: FormState) => {
    const result = validateReferralInput(values, user.hospital_id);
    return result.valid ? undefined : result.issues.find((issue) => issue.field === field)?.message;
  };

  const set = (field: ReferralField, value: string) => {
    const next = {
      ...form,
      [field]: value,
      ...(field === "receiving_hospital_id" ? { destination_department_id: "" } : {}),
    };
    setForm((f) => ({
      ...f,
      [field]: value,
      ...(field === "receiving_hospital_id" ? { destination_department_id: "" } : {}),
    }));
    setFormError(null);
    if (touched[field]) setErrors((current) => ({ ...current, [field]: fieldError(field, next) }));
    if (field === "receiving_hospital_id" && touched.destination_department_id) {
      setErrors((current) => ({ ...current, destination_department_id: fieldError("destination_department_id", next) }));
    }
  };

  const blurField = (field: ReferralField) => {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors((current) => ({ ...current, [field]: fieldError(field, form) }));
  };

  const applyIssues = (issues: ValidationIssue[]) => {
    const map: Partial<Record<ReferralField, string>> = {};
    for (const i of issues) map[i.field] ??= i.message;
    setErrors(map);
    setTouched((current) => ({
      ...current,
      ...Object.fromEntries(issues.map((issue) => [issue.field, true])),
    }));
    const first = issues[0]?.field;
    if (first) document.getElementById(first)?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const check = validateReferralInput(form, user.hospital_id);
    if (!check.valid) {
      applyIssues(check.issues);
      setFormError(`Please correct ${check.issues.length} highlighted field${check.issues.length > 1 ? "s" : ""}.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        if (Array.isArray(data.issues)) applyIssues(data.issues);
        setFormError(data.error ?? "The referral was not submitted.");
        return;
      }
      setResult(data as SubmitResult);
      window.scrollTo({ top: 0 });
    } catch {
      setFormError(
        "No response from the server. Check your Outgoing referrals list before resubmitting."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const retry = async () => {
    if (!result) return;
    setRetrying(true);
    try {
      const res = await fetch(`/api/referrals/${result.referralId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RETRY_NOTIFICATION" }),
      });
      const data = await res.json();
      setResult({ ...result, notification: data.notification ?? { delivered: false, errorMessage: data.error } });
    } finally {
      setRetrying(false);
    }
  };

  if (result) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-5">
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-7 shadow-xs space-y-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">Referral Submitted</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">{formatDateTime(result.referralDate)}</p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Reference Number</div>
            <div className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1">{result.referralId}</div>
            <div className="text-sm text-slate-700 dark:text-slate-300 mt-3">
              Designated Hospital: <strong>{result.receivingHospitalName}</strong> → {result.destinationDepartmentName}
            </div>
          </div>

          {result.notification.delivered ? (
            <Alert tone="success" title="Receiving hospital notified">
              {result.receivingHospitalName} has been notified and can now review the referral and treatment summary.
            </Alert>
          ) : (
            <Alert tone="error" title="Receiving hospital not notified">
              <p>{result.notification.errorMessage}</p>
              <button
                type="button"
                onClick={retry}
                disabled={retrying}
                className="mt-3 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {retrying ? "Retrying…" : "Retry notification"}
              </button>
            </Alert>
          )}

          <div className="flex flex-wrap gap-3">
            <Link href={`/referrals/${result.referralId}`} className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold">
              View Referral
            </Link>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setForm(EMPTY);
                setErrors({});
                setTouched({});
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold cursor-pointer"
            >
              New Referral
            </button>
            <Link href="/" className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const textField = (field: ReferralField, multiline = false, placeholder = "") => {
    const rule = TEXT_RULES[field]!;
    const err = errors[field];
    return (
      <div className={multiline ? "md:col-span-2" : ""}>
        <label htmlFor={field} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
          {rule.label} {rule.required && <span className="text-rose-600">*</span>}
        </label>
        {multiline ? (
          <textarea
            id={field}
            rows={3}
            value={form[field]}
            maxLength={rule.max}
            placeholder={placeholder}
            onChange={(e) => set(field, e.target.value)}
            onBlur={() => blurField(field)}
            aria-invalid={!!err}
            aria-describedby={err ? `${field}-hint` : undefined}
            className={inputClass(!!err)}
          />
        ) : (
          <input
            id={field}
            value={form[field]}
            type={field === "contact_number" ? "tel" : "text"}
            inputMode={field === "contact_number" ? "numeric" : undefined}
            maxLength={field === "contact_number" ? 15 : rule.max}
            placeholder={placeholder}
            onChange={(e) =>
              set(
                field,
                field === "contact_number"
                  ? e.target.value.replace(/\D/g, "").slice(0, 15)
                  : e.target.value
              )
            }
            onBlur={() => blurField(field)}
            aria-invalid={!!err}
            aria-describedby={err ? `${field}-hint` : undefined}
            className={inputClass(!!err)}
          />
        )}
        {err && <p id={`${field}-hint`} className="text-[11px] mt-1 text-rose-600 font-medium">{err}</p>}
      </div>
    );
  };

  const selectField = (
    field: ReferralField,
    label: string,
    choices: Array<{ value: string; label: string }>,
    placeholder: string,
    disabled = false
  ) => {
    const err = errors[field];
    return (
      <div>
        <label htmlFor={field} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
          {label} <span className="text-rose-600">*</span>
        </label>
        <select
          id={field}
          value={form[field]}
          disabled={disabled}
          onChange={(e) => set(field, e.target.value)}
          onBlur={() => blurField(field)}
          aria-invalid={!!err}
          aria-describedby={err ? `${field}-error` : undefined}
          className={`${inputClass(!!err)} disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400`}
        >
          <option value="">{placeholder}</option>
          {choices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        {err && <p id={`${field}-error`} className="text-[11px] mt-1 text-rose-600 font-medium">{err}</p>}
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <HospitalLogo
            src={user.hospital_image}
            name={user.hospital_name}
            className="w-16 h-16 rounded-2xl ring-2 ring-teal-500/35 shadow-sm"
          />
          <div>
            <Link href="/" className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white inline-flex items-center gap-1.5">
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">New Patient Referral</h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Referring Hospital: <strong>{user.hospital_name}</strong> ({user.hospital_location}) · {user.incharge}
            </p>
          </div>
        </div>
      </div>

      {formError && <Alert tone="error">{formError}</Alert>}

      <form onSubmit={submit} noValidate className="space-y-6">
        <Section title="1. Receiving Hospital & Department">
          {selectField(
            "receiving_hospital_id",
            "Receiving hospital",
            (options ?? []).map((h) => ({ value: h.hospital_id, label: `${h.hospital_name} — ${h.hospital_location}` })),
            options ? "Select hospital…" : "Loading…"
          )}
          {selectField(
            "destination_department_id",
            "Destination department",
            departments.map((d) => ({ value: d.dept_id, label: d.dept_name })),
            form.receiving_hospital_id ? "Select department…" : "Select a hospital first",
            !form.receiving_hospital_id
          )}
          {selectField(
            "urgency",
            "Urgency",
            [
              { value: "EMERGENCY", label: "Emergency" },
              { value: "URGENT", label: "Urgent" },
              { value: "ROUTINE", label: "Routine" },
            ],
            "Select urgency…"
          )}
        </Section>

        <Section title="2. Patient Details">
          {textField("patient_name")}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="age" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Age (years) <span className="text-rose-600">*</span>
              </label>
              <input
                id="age"
                type="text"
                min={1}
                max={130}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={form.age}
                onChange={(e) => set("age", e.target.value.replace(/\D/g, "").slice(0, 3))}
                onBlur={() => blurField("age")}
                aria-invalid={!!errors.age}
                aria-describedby={errors.age ? "age-error" : undefined}
                className={inputClass(!!errors.age)}
              />
              {errors.age && <p id="age-error" className="text-[11px] mt-1 text-rose-600 font-medium">{errors.age}</p>}
            </div>
            {selectField(
              "gender",
              "Gender",
              [
                { value: "Male", label: "Male" },
                { value: "Female", label: "Female" },
                { value: "Other", label: "Other" },
              ],
              "Select…"
            )}
          </div>
          {textField("contact_number", false, "923001234567")}
          {textField("national_id_or_mrn")}
        </Section>

        <Section title="3. Clinical Presentation">
          {textField("presenting_condition", true)}
          {textField("referral_reason", true)}
          {textField("clinical_details", true, "BP, HR, SpO2, RR, Temp, GCS")}
        </Section>

        <Section title="4. Pre-Referral Treatment">
          {textField("investigations_done", true)}
          {textField("medications_given", true)}
          {textField("procedures_performed", true)}
          {textField("clinical_notes", true)}
        </Section>

        <div className="flex justify-end gap-3">
          <Link href="/" className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || !options}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <Send className="w-4 h-4" />
            {submitting ? "Submitting…" : "Submit Referral"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
      <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
      {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">{children}</div>
    </section>
  );
}

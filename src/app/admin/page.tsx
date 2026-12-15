"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { useSession } from "@/components/useSession";
import { AdminContentSkeleton, Alert, HospitalLogo, formatDateTime } from "@/components/ui";
import type { AuditLogRecord, DepartmentRecord, PublicHospital } from "@/lib/db";

interface Hospital extends PublicHospital {
  departments: DepartmentRecord[];
}

interface AdminData {
  role: string;
  hospitals: Hospital[];
  auditLogs: AuditLogRecord[];
}

type Feedback = { tone: "success" | "error"; text: string } | null;

async function postAdmin(payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return res.ok ? { ok: true } : { ok: false, error: data.error ?? "Request failed." };
  } catch {
    return { ok: false, error: "No response from the server." };
  }
}

const input =
  "w-full px-3.5 py-2.5 text-sm sm:text-base rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-teal-600";

type HospitalFormField = "hospital_name" | "hospital_location" | "hospital_image" | "incharge" | "incharge_email" | "password" | "departments";

function validateHospitalField(field: HospitalFormField, value: string, required = true): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return required ? "This field is required." : undefined;
  if (field === "hospital_name" && trimmed.length < 2) return "Enter at least 2 characters.";
  if (field === "hospital_location" && trimmed.length < 2) return "Enter at least 2 characters.";
  if (field === "incharge" && trimmed.length < 2) return "Enter at least 2 characters.";
  if (field === "incharge_email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return "Enter a valid email address.";
  }
  if (field === "password" && value.length < 8) return "Password must be at least 8 characters.";
  if (field === "hospital_image") {
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return undefined;
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "http:" && url.protocol !== "https:") return "Enter a valid http or https URL.";
    } catch {
      return "Enter a valid http or https URL.";
    }
  }
  if (field === "departments") {
    const names = trimmed.split(/[\n,]/).map((name) => name.trim()).filter(Boolean);
    if (names.length === 0) return "Add at least one department.";
    if (names.some((name) => name.length < 2 || name.length > 120)) return "Each department must be 2-120 characters.";
    if (new Set(names.map((name) => name.toLowerCase())).size !== names.length) return "Remove duplicate department names.";
  }
  return undefined;
}

export default function AdminPage() {
  const { user } = useSession(true);
  const [data, setData] = useState<AdminData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [tab, setTab] = useState<"HOSPITALS" | "AUDIT">("HOSPITALS");
  const [auditFilter, setAuditFilter] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load.");
      setData(json);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load.");
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AdminContentSkeleton />
      </div>
    );
  }
  const isAdmin = user.role === "NETWORK_ADMIN";

  const run = async (payload: Record<string, unknown>, success: string) => {
    setFeedback(null);
    const r = await postAdmin(payload);
    setFeedback(r.ok ? { tone: "success", text: success } : { tone: "error", text: r.error! });
    if (r.ok) await load();
    return r.ok;
  };

  const f = auditFilter.trim().toLowerCase();
  const logs = (data?.auditLogs ?? []).filter(
    (l) => !f || [l.action, l.actor_incharge, l.actor_hospital_name ?? "", l.target_id, l.details].join(" ").toLowerCase().includes(f)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs flex items-center gap-4">
        {!isAdmin && user.hospital_image && (
          <HospitalLogo
            src={user.hospital_image}
            name={user.hospital_name}
            className="w-16 h-16 rounded-2xl ring-2 ring-teal-500/35 shadow-sm"
          />
        )}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {isAdmin ? "Network & Audit Administration" : "My Hospital & Logs"}
          </h1>
          {!isAdmin && (
            <p className="text-base text-slate-600 dark:text-slate-300 mt-1">
              {user.hospital_name} · {user.hospital_location}
            </p>
          )}
        </div>
      </div>

      {loadError && <Alert tone="error">{loadError}</Alert>}
      {feedback && <Alert tone={feedback.tone}>{feedback.text}</Alert>}

      <div className="flex gap-2.5">
        {(["HOSPITALS", "AUDIT"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-5 py-2.5 rounded-xl text-sm sm:text-base font-semibold cursor-pointer transition ${
              tab === t
                ? "bg-teal-600 text-white shadow-xs"
                : "bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {t === "HOSPITALS"
              ? isAdmin
                ? "Hospitals & Departments"
                : "My Hospital & Departments"
              : `${isAdmin ? "System Audit Log" : "My Audit Log"}${data ? ` (${data.auditLogs.length})` : ""}`}
          </button>
        ))}
      </div>

      {!data ? (
        !loadError && <AdminContentSkeleton />
      ) : tab === "HOSPITALS" ? (
        <div className="space-y-4">
          {isAdmin && <CreateHospitalForm onCreate={(p) => run({ action: "CREATE_HOSPITAL", ...p }, "Hospital created.")} />}
          {data.hospitals.map((h) =>
            isAdmin ? (
              <EditableHospital key={h.hospital_id} hospital={h} currentHospitalId={user.hospital_id} run={run} />
            ) : (
              <HospitalDepartmentsView key={h.hospital_id} hospital={h} run={run} />
            )
          )}
        </div>
      ) : (
        <div className="bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
            <input
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              placeholder="Filter by action, user, reference…"
              aria-label="Filter audit log"
              className="px-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-80 outline-none focus:border-teal-600"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 text-left border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3.5 whitespace-nowrap">Time</th>
                  <th className="px-5 py-3.5">Action</th>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Target</th>
                  <th className="px-5 py-3.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-base text-slate-500">No audit entries.</td>
                  </tr>
                )}
                {logs.map((l) => (
                  <tr key={l.audit_id} className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400">{formatDateTime(l.created_at)}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold ${
                          /FAILED|UNAUTHORIZED/.test(l.action)
                            ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                            : /ESCALATION/.test(l.action)
                              ? "bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {l.action}
                      </span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="font-medium text-slate-900 dark:text-white">{l.actor_incharge}</span>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{l.actor_hospital_name ?? l.actor_hospital_id}</div>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs sm:text-sm">{l.target_id}</td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300 max-w-xl">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function HospitalDepartmentsView({
  hospital,
  run,
}: {
  hospital: Hospital;
  run: (payload: Record<string, unknown>, success: string) => Promise<boolean>;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [deptName, setDeptName] = useState("");
  const [saving, setSaving] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);

  const submitDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deptName.trim().length < 2 || deptName.trim().length > 120) {
      setDeptError("Department name must be 2-120 characters.");
      return;
    }
    setSaving(true);
    const ok = await run(
      { action: "ADD_DEPARTMENT", hospital_id: hospital.hospital_id, dept_name: deptName.trim() },
      `Added department "${deptName.trim()}".`
    );
    setSaving(false);
    if (ok) {
      setDeptName("");
      setFormOpen(false);
      setDeptError(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex items-center gap-4">
        <HospitalLogo
          src={hospital.hospital_image}
          name={hospital.hospital_name}
          className="w-16 h-16 rounded-2xl ring-2 ring-teal-500/35 shadow-sm"
        />
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-3 py-0.5 text-sm font-mono font-semibold rounded-md bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30">
              {hospital.hospital_id}
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{hospital.hospital_name}</h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
            {hospital.hospital_location} · In-Charge: <strong className="text-slate-900 dark:text-white">{hospital.incharge}</strong> ({hospital.incharge_email})
          </p>
        </div>
      </div>

      <div className="bg-white/92 dark:bg-slate-900/92 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Hospital Departments ({hospital.departments.length})
          </h3>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {hospital.departments.length === 0 && (
            <li className="px-6 py-8 text-center text-sm text-slate-500">No departments added yet.</li>
          )}
          {hospital.departments.map((d, index) => (
            <li key={d.dept_id} className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
              <div className="flex items-center gap-3">
                <span className="text-sm font-mono text-slate-400 w-6">{index + 1}.</span>
                <span className="px-2.5 py-0.5 text-xs font-mono rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  {d.dept_id}
                </span>
                <span className="text-base font-medium text-slate-900 dark:text-white">{d.dept_name}</span>
              </div>
              <button
                type="button"
                title={`Remove ${d.dept_name}`}
                onClick={() => {
                  if (confirm(`Remove "${d.dept_name}" from ${hospital.hospital_name}?`)) {
                    run({ action: "DELETE_DEPARTMENT", dept_id: d.dept_id }, `Removed ${d.dept_name}.`);
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-sm text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Remove
              </button>
            </li>
          ))}
        </ul>

        <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
          {!formOpen ? (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" /> Add New Department
            </button>
          ) : (
            <form onSubmit={submitDept} noValidate className="space-y-3 max-w-md">
              <div className="flex items-center justify-between">
                <label htmlFor="new-dept-name" className="block text-sm font-bold text-slate-900 dark:text-white">
                  New Department Name <span className="text-rose-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setDeptName("");
                  }}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                id="new-dept-name"
                value={deptName}
                maxLength={120}
                onChange={(e) => {
                  const value = e.target.value;
                  setDeptName(value);
                  if (deptError) {
                    setDeptError(
                      value.trim().length < 2
                        ? "Enter at least 2 characters."
                        : value.trim().length > 120
                          ? "Department name must be 120 characters or fewer."
                          : null
                    );
                  }
                }}
                onBlur={() => {
                  if (deptName.trim().length < 2) setDeptError("Enter at least 2 characters.");
                }}
                aria-invalid={!!deptError}
                aria-describedby={deptError ? "new-dept-error" : undefined}
                placeholder="e.g. Pulmonology & Respiratory Care"
                className={`${input} ${deptError ? "border-rose-400 focus:border-rose-500" : ""}`}
              />
              {deptError && <p id="new-dept-error" className="text-xs font-medium text-rose-600">{deptError}</p>}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Adding…" : "Save Department"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setDeptName("");
                  }}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function CreateHospitalForm({ onCreate }: { onCreate: (p: Record<string, unknown>) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<HospitalFormField, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<HospitalFormField, string>>>({});
  const [form, setForm] = useState({
    hospital_name: "",
    hospital_location: "",
    hospital_image: "",
    incharge: "",
    incharge_email: "",
    password: "",
    departments: "",
  });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-xs"
      >
        <Plus className="w-4 h-4" /> Add Hospital
      </button>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = Object.fromEntries(
      (Object.keys(form) as HospitalFormField[])
        .map((key) => [key, validateHospitalField(key, form[key], key !== "hospital_image")])
        .filter(([, error]) => !!error)
    ) as Partial<Record<HospitalFormField, string>>;
    setErrors(nextErrors);
    setTouched(Object.fromEntries((Object.keys(form) as HospitalFormField[]).map((key) => [key, true])));
    const firstInvalid = Object.keys(nextErrors)[0] as HospitalFormField | undefined;
    if (firstInvalid) {
      document.getElementById(`new-${firstInvalid}`)?.focus();
      return;
    }

    setSaving(true);
    const ok = await onCreate({
      ...form,
      departments: form.departments.split(/[\n,]/).map((d) => d.trim()).filter(Boolean),
    });
    setSaving(false);
    if (ok) {
      setOpen(false);
      setForm({ hospital_name: "", hospital_location: "", hospital_image: "", incharge: "", incharge_email: "", password: "", departments: "" });
      setTouched({});
      setErrors({});
    }
  };

  const updateField = (key: HospitalFormField, value: string) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (touched[key]) setErrors((current) => ({ ...current, [key]: validateHospitalField(key, value, key !== "hospital_image") }));
  };

  const field = (key: Exclude<HospitalFormField, "departments">, label: string, type = "text", required = true) => {
    const err = errors[key];
    return (
    <div>
      <label htmlFor={`new-${key}`} className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
        {label} {required && <span className="text-rose-600">*</span>}
      </label>
      <input
        id={`new-${key}`}
        type={type}
        maxLength={key === "hospital_image" ? 500 : 250}
        value={form[key]}
        onChange={(e) => updateField(key, e.target.value)}
        onBlur={() => {
          setTouched((current) => ({ ...current, [key]: true }));
          setErrors((current) => ({ ...current, [key]: validateHospitalField(key, form[key], key !== "hospital_image") }));
        }}
        aria-invalid={!!err}
        aria-describedby={err ? `new-${key}-error` : undefined}
        className={`${input} ${err ? "border-rose-400 focus:border-rose-500" : ""}`}
      />
      {err && <p id={`new-${key}-error`} className="mt-1 text-xs font-medium text-rose-600">{err}</p>}
    </div>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-teal-500/40 p-6 space-y-4 shadow-xs">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">New Hospital &amp; In-Charge Account</h2>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer" aria-label="Close">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {field("hospital_name", "Hospital name")}
        {field("hospital_location", "Address / Location")}
        {field("incharge", "In-Charge full name")}
        {field("incharge_email", "In-Charge email", "email")}
        {field("password", "Initial password (min 8 characters)", "password")}
        {field("hospital_image", "Logo / Photo URL (optional)", "url", false)}
        <div className="md:col-span-2">
          <label htmlFor="new-departments" className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Departments <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="new-departments"
            rows={3}
            value={form.departments}
            onChange={(e) => updateField("departments", e.target.value)}
            onBlur={() => {
              setTouched((current) => ({ ...current, departments: true }));
              setErrors((current) => ({ ...current, departments: validateHospitalField("departments", form.departments) }));
            }}
            aria-invalid={!!errors.departments}
            aria-describedby={errors.departments ? "new-departments-error" : undefined}
            placeholder="One per line, or comma-separated"
            className={`${input} ${errors.departments ? "border-rose-400 focus:border-rose-500" : ""}`}
          />
          {errors.departments && <p id="new-departments-error" className="mt-1 text-xs font-medium text-rose-600">{errors.departments}</p>}
        </div>
      </div>
      <button
        type="submit"
        disabled={saving}
        className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
      >
        {saving ? "Creating…" : "Create Hospital"}
      </button>
    </form>
  );
}

function EditableHospital({
  hospital,
  currentHospitalId,
  run,
}: {
  hospital: Hospital;
  currentHospitalId: string;
  run: (payload: Record<string, unknown>, success: string) => Promise<boolean>;
}) {
  const isSelf = hospital.hospital_id === currentHospitalId;
  const isAdminAccount = hospital.role === "NETWORK_ADMIN";
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newDept, setNewDept] = useState("");
  const [departmentError, setDepartmentError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<HospitalFormField, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<HospitalFormField, boolean>>>({});
  const [form, setForm] = useState({
    hospital_name: hospital.hospital_name,
    hospital_location: hospital.hospital_location,
    hospital_image: hospital.hospital_image ?? "",
    incharge: hospital.incharge,
    incharge_email: hospital.incharge_email,
    password: "",
    is_active: !!hospital.is_active,
  });

  useEffect(() => {
    setForm({
      hospital_name: hospital.hospital_name,
      hospital_location: hospital.hospital_location,
      hospital_image: hospital.hospital_image ?? "",
      incharge: hospital.incharge,
      incharge_email: hospital.incharge_email,
      password: "",
      is_active: !!hospital.is_active,
    });
  }, [hospital]);

  const save = async () => {
    const editableFields: Exclude<HospitalFormField, "departments">[] = [
      "hospital_name",
      "hospital_location",
      "incharge",
      "incharge_email",
      "hospital_image",
      "password",
    ];
    const nextErrors = Object.fromEntries(
      editableFields
        .map((key) => [key, validateHospitalField(key, form[key], key !== "hospital_image" && key !== "password")])
        .filter(([, error]) => !!error)
    ) as Partial<Record<HospitalFormField, string>>;
    setFieldErrors(nextErrors);
    setTouched((current) => ({
      ...current,
      ...Object.fromEntries(editableFields.map((key) => [key, true])),
    }));
    const firstInvalid = Object.keys(nextErrors)[0] as HospitalFormField | undefined;
    if (firstInvalid) {
      document.getElementById(`${hospital.hospital_id}-${firstInvalid}`)?.focus();
      return;
    }

    setSaving(true);
    const ok = await run({ action: "UPDATE_HOSPITAL", hospital_id: hospital.hospital_id, ...form }, `${form.hospital_name} updated.`);
    setSaving(false);
    if (ok) setEditing(false);
  };

  return (
    <div className={`bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border p-6 shadow-xs ${hospital.is_active ? "border-slate-200 dark:border-slate-800" : "border-slate-300 dark:border-slate-800 opacity-75"}`}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-4">
          {!isAdminAccount && (
            <HospitalLogo
              src={hospital.hospital_image}
              name={hospital.hospital_name}
              className="w-16 h-16 rounded-2xl ring-2 ring-teal-500/30"
            />
          )}
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-0.5 text-xs font-mono font-semibold rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {hospital.hospital_id}
              </span>
              <span className="text-lg font-bold text-slate-900 dark:text-white">{hospital.hospital_name}</span>
              {isAdminAccount && <span className="px-2.5 py-0.5 text-xs font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 rounded-full">Network &amp; Audit Admin</span>}
              {isSelf && !isAdminAccount && <span className="px-2.5 py-0.5 text-xs font-semibold bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/30 rounded-full">Your hospital</span>}
              {!hospital.is_active && <span className="px-2.5 py-0.5 text-xs font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full">Inactive</span>}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {hospital.hospital_location} · {hospital.incharge} · <span className="font-mono">{hospital.incharge_email}</span>
            </p>
          </div>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold cursor-pointer"
          >
            Edit Account
          </button>
        )}
      </div>

      {editing && (
        <div className="mt-4 grid md:grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          {(
            [
              ["hospital_name", "Hospital name"],
              ["hospital_location", "Location"],
              ["incharge", "In-Charge full name"],
              ["incharge_email", "In-Charge email"],
              ["hospital_image", "Logo / Photo URL"],
            ] as const
          ).map(([key, label]) => {
            const err = fieldErrors[key];
            return (
            <div key={key}>
              <label htmlFor={`${hospital.hospital_id}-${key}`} className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">{label}</label>
              <input
                id={`${hospital.hospital_id}-${key}`}
                type={key === "incharge_email" ? "email" : key === "hospital_image" ? "url" : "text"}
                maxLength={key === "hospital_image" ? 500 : 250}
                value={form[key]}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm({ ...form, [key]: value });
                  if (touched[key]) {
                    setFieldErrors((current) => ({
                      ...current,
                      [key]: validateHospitalField(key, value, key !== "hospital_image"),
                    }));
                  }
                }}
                onBlur={() => {
                  setTouched((current) => ({ ...current, [key]: true }));
                  setFieldErrors((current) => ({
                    ...current,
                    [key]: validateHospitalField(key, form[key], key !== "hospital_image"),
                  }));
                }}
                aria-invalid={!!err}
                aria-describedby={err ? `${hospital.hospital_id}-${key}-error` : undefined}
                className={`${input} ${err ? "border-rose-400 focus:border-rose-500" : ""}`}
              />
              {err && <p id={`${hospital.hospital_id}-${key}-error`} className="mt-1 text-xs font-medium text-rose-600">{err}</p>}
            </div>
            );
          })}
          <div>
            <label htmlFor={`${hospital.hospital_id}-password`} className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Reset password (leave blank to keep current)
            </label>
            <input
              id={`${hospital.hospital_id}-password`}
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => {
                const value = e.target.value;
                setForm({ ...form, password: value });
                if (touched.password) {
                  setFieldErrors((current) => ({ ...current, password: validateHospitalField("password", value, false) }));
                }
              }}
              onBlur={() => {
                setTouched((current) => ({ ...current, password: true }));
                setFieldErrors((current) => ({ ...current, password: validateHospitalField("password", form.password, false) }));
              }}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={fieldErrors.password ? `${hospital.hospital_id}-password-error` : undefined}
              className={`${input} ${fieldErrors.password ? "border-rose-400 focus:border-rose-500" : ""}`}
            />
            {fieldErrors.password && <p id={`${hospital.hospital_id}-password-error`} className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.password}</p>}
          </div>
          {!isSelf && !isAdminAccount && (
            <label className="flex items-center gap-2 text-sm self-end pb-2">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Account active (can sign in and receive referrals)
            </label>
          )}
          <div className="md:col-span-2 flex gap-2">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" /> {saving ? "Saving…" : "Save Changes"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {!isAdminAccount && (
        <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div className="text-sm font-semibold text-slate-600 dark:text-slate-300 mb-2.5">Departments</div>
          <div className="flex flex-wrap gap-2">
            {hospital.departments.map((d) => (
              <span key={d.dept_id} className="pl-3 pr-2 py-1 text-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center gap-1.5">
                {d.dept_name}
                <button
                  type="button"
                  title={`Remove ${d.dept_name}`}
                  aria-label={`Remove ${d.dept_name}`}
                  onClick={() => {
                    if (confirm(`Remove "${d.dept_name}" from ${hospital.hospital_name}?`)) {
                      run({ action: "DELETE_DEPARTMENT", dept_id: d.dept_id }, `Removed ${d.dept_name}.`);
                    }
                  }}
                  className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (newDept.trim().length < 2 || newDept.trim().length > 120) {
                setDepartmentError("Department name must be 2-120 characters.");
                return;
              }
              const ok = await run({ action: "ADD_DEPARTMENT", hospital_id: hospital.hospital_id, dept_name: newDept }, `Added ${newDept.trim()}.`);
              if (ok) {
                setNewDept("");
                setDepartmentError(null);
              }
            }}
            noValidate
            className="flex flex-wrap gap-2 mt-3"
          >
            <input
              value={newDept}
              maxLength={120}
              onChange={(e) => {
                const value = e.target.value;
                setNewDept(value);
                if (departmentError) {
                  setDepartmentError(
                    value.trim().length < 2
                      ? "Enter at least 2 characters."
                      : value.trim().length > 120
                        ? "Department name must be 120 characters or fewer."
                        : null
                  );
                }
              }}
              onBlur={() => {
                if (newDept.trim().length < 2) setDepartmentError("Enter at least 2 characters.");
              }}
              aria-invalid={!!departmentError}
              aria-describedby={departmentError ? `${hospital.hospital_id}-department-error` : undefined}
              placeholder="New department name"
              aria-label={`New department for ${hospital.hospital_name}`}
              className={`px-3.5 py-2 text-sm rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-white w-72 outline-none focus:border-teal-600 ${departmentError ? "border-rose-400" : "border-slate-300 dark:border-slate-700"}`}
            />
            {departmentError && <p id={`${hospital.hospital_id}-department-error`} className="self-center text-xs font-medium text-rose-600">{departmentError}</p>}
            <button type="submit" className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" /> Add
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

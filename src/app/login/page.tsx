"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { useSession } from "@/components/useSession";
import { Alert, HospitalLogo, Skeleton } from "@/components/ui";
import ThemeToggle from "@/components/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const { session } = useSession(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const validateEmail = (value: string) => {
    if (!value.trim()) return "Email address is required.";
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? undefined : "Enter a valid email address.";
  };
  const validatePassword = (value: string) =>
    value ? undefined : "Password is required.";

  useEffect(() => {
    if (session?.authenticated) router.replace("/");
  }, [session, router]);

  const signIn = async (targetEmail: string, targetPassword: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed.");
        setLoading(false);
        return;
      }
      window.location.replace("/");
    } catch {
      setError("Cannot reach the server. Check your connection and try again.");
      setLoading(false);
    }
  };

  const demoAccounts = session?.demoAccounts ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center py-12 px-4 sm:px-6 relative transition-colors">
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-xl space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 p-8 sm:p-11">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center text-white shadow-md shrink-0">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-7 h-7" aria-hidden="true">
                <path d="M8.1958 10.318v9.576L.4531 24v-9.3298zm7.6591-4.162 7.692 4.1616v9.5736L15.8532 24v-9.3302l-7.6577-4.3522ZM8.196 0v9.576L.453 13.8027v-9.648Z" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white leading-tight">CareTransfer</h1>
              <p className="text-base text-slate-500 dark:text-slate-400 mt-0.5">Patient Referral &amp; Admission Portal</p>
            </div>
          </div>

          {error && <Alert tone="error" className="mb-6">{error}</Alert>}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const nextErrors = {
                email: validateEmail(email),
                password: validatePassword(password),
              };
              setTouched({ email: true, password: true });
              setFieldErrors(nextErrors);
              if (nextErrors.email || nextErrors.password) return;
              signIn(email, password);
            }}
            className="space-y-6"
            noValidate
          >
            <div>
              <label htmlFor="email" className="block text-base font-semibold text-slate-700 dark:text-slate-200 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    const value = e.target.value;
                    setEmail(value);
                    if (touched.email) setFieldErrors((current) => ({ ...current, email: validateEmail(value) }));
                  }}
                  onBlur={() => {
                    setTouched((current) => ({ ...current, email: true }));
                    setFieldErrors((current) => ({ ...current, email: validateEmail(email) }));
                  }}
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                  placeholder="incharge@hospital.org"
                  className={`w-full pl-12 pr-4 py-4 text-base rounded-2xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 outline-none transition ${
                    fieldErrors.email
                      ? "border-rose-400 focus:ring-rose-500/20"
                      : "border-slate-300 dark:border-slate-700 focus:border-teal-600 focus:ring-teal-500/20"
                  }`}
                />
              </div>
              {fieldErrors.email && <p id="email-error" className="mt-1 text-sm font-medium text-rose-600">{fieldErrors.email}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-base font-semibold text-slate-700 dark:text-slate-200 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    const value = e.target.value;
                    setPassword(value);
                    if (touched.password) setFieldErrors((current) => ({ ...current, password: validatePassword(value) }));
                  }}
                  onBlur={() => {
                    setTouched((current) => ({ ...current, password: true }));
                    setFieldErrors((current) => ({ ...current, password: validatePassword(password) }));
                  }}
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby={fieldErrors.password ? "password-error" : undefined}
                  placeholder="••••••••"
                  className={`w-full pl-12 pr-14 py-4 text-base rounded-2xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 outline-none transition ${
                    fieldErrors.password
                      ? "border-rose-400 focus:ring-rose-500/20"
                      : "border-slate-300 dark:border-slate-700 focus:border-teal-600 focus:ring-teal-500/20"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-teal-700 dark:hover:text-teal-300 rounded-lg focus-visible:outline-2 focus-visible:outline-teal-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {fieldErrors.password && <p id="password-error" className="mt-1 text-sm font-medium text-rose-600">{fieldErrors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold text-base rounded-2xl shadow-sm transition flex items-center justify-center gap-2.5 cursor-pointer"
            >
              {loading ? "Signing in…" : "Sign in"}
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>

          {!session ? (
            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <Skeleton className="h-4 w-28" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-xl" />
                ))}
              </div>
            </div>
          ) : demoAccounts.length > 0 && (
            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Quick Sign-In
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {demoAccounts.map((a) => {
                  const isAdmin = a.role === "NETWORK_ADMIN";
                  return (
                    <button
                      key={a.hospital_id}
                      type="button"
                      disabled={loading}
                      onClick={() => signIn(a.incharge_email, a.default_password)}
                      className={`p-3 rounded-xl text-left border transition cursor-pointer disabled:opacity-50 flex items-center gap-3 ${
                        isAdmin
                          ? "border-indigo-200 dark:border-indigo-800 bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/70 text-slate-800 dark:text-slate-100 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:border-teal-300 dark:hover:border-teal-800"
                      }`}
                    >
                      {isAdmin ? (
                        <div className="w-10 h-10 rounded-xl bg-indigo-600/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                      ) : (
                        <HospitalLogo
                          src={a.hospital_image}
                          name={a.hospital_name}
                          className="w-10 h-10 rounded-xl"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">
                          {isAdmin ? "Network & Audit Admin" : a.hospital_name}
                        </div>
                        <div className="text-xs opacity-75 truncate">
                          {a.hospital_location || a.incharge}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

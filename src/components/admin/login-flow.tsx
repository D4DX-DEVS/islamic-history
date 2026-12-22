"use client";
import { useState, useTransition } from "react";
import QRCode from "qrcode";
import { adminBeginEnrollment, adminConfirmEnrollment, signInWithPassword } from "@/server/actions/auth";
import { A } from "@/i18n/strings-admin";
import { isSixDigits, type LoginStep } from "./login-helpers";
import { CopyButton, RecoveryCodes } from "./recovery-codes";
import { authErrorToast, queueAuthNotice } from "@/components/ui/auth-notice";

const t = A.en.login;
const input = "min-h-11 w-full rounded-xl border border-brown/30 bg-white px-3.5 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";
const primary = "min-h-11 w-full rounded-xl bg-brown px-4 font-bold text-amber-soft disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";
const linkBtn = "min-h-11 text-sm font-semibold text-brown underline";

const msg = (code: string) => t.errors[code] ?? t.errors.GENERIC;

export function LoginFlow({ next, expired }: { next: string; expired: boolean }) {
  const [step, setStep] = useState<LoginStep>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [recovery, setRecovery] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const go = (s: LoginStep) => { setStep(s); setError(null); setCode(""); };
  const success = () => {
    setPassword("");
    setCode("");
    queueAuthNotice("signedIn");
    window.location.assign(next); // hard navigation: new session cookie must reach middleware + layouts
  };
  // Failed sign-in: keep the inline message and also show it as an error toast.
  const fail = (m: string) => { setError(m); authErrorToast(m); };
  const reset = () => { go("credentials"); setPassword(""); setSecret(""); setQr(""); setRecovery([]); };

  const submitCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError(t.errors.FIELDS);
    setError(null);
    start(async () => {
      try {
        const r = await signInWithPassword({ email: email.trim(), password });
        if (r.ok) return success();
        if (r.code === "TOTP_REQUIRED") return go("totp");
        if (r.code === "TWO_FACTOR_SETUP_REQUIRED") return go("enrol-start");
        fail(msg(r.code === "INVALID_CREDENTIALS" ? "INVALID_CREDENTIALS" : r.code));
      } catch { fail(t.errors.GENERIC); }
    });
  };

  const submitTotp = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim();
    if (!c) return setError(t.errors.CODE_REQUIRED);
    setError(null);
    start(async () => {
      try {
        const r = await signInWithPassword({ email: email.trim(), password, totp: c });
        if (r.ok) return success();
        fail(msg(r.code));
      } catch { fail(t.errors.GENERIC); }
    });
  };

  const beginEnrol = () => {
    setError(null);
    start(async () => {
      try {
        const r = await adminBeginEnrollment({ email: email.trim(), password });
        if (!r.ok) return setError(msg(r.code));
        setSecret(r.secret);
        setQr(await QRCode.toDataURL(r.uri, { width: 220, margin: 1 }));
        go("enrol-confirm");
      } catch { setError(t.errors.GENERIC); }
    });
  };

  const confirmEnrol = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSixDigits(code)) return setError(t.errors.CODE_FORMAT);
    setError(null);
    start(async () => {
      try {
        const r = await adminConfirmEnrollment({ email: email.trim(), password, code: code.trim() });
        if (!r.ok) return setError(msg(r.code));
        setRecovery(r.recoveryCodes);
        setSecret("");
        setQr("");
        go("recovery");
      } catch { setError(t.errors.GENERIC); }
    });
  };

  return (
    <div className="space-y-4">
      {expired && step === "credentials" && (
        <p role="status" className="rounded-xl border border-amber bg-amber/20 px-3.5 py-2.5 text-sm font-semibold text-brown">{t.expired}</p>
      )}
      <div className="rounded-2xl border border-brown/15 bg-cream p-6 shadow-sm sm:p-8">
        {step === "credentials" && (
          <form onSubmit={submitCredentials} noValidate className="space-y-4">
            <h1 className="font-head text-2xl font-bold text-brown">{t.title}</h1>
            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-semibold text-brown">{t.email}</label>
              <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
            </div>
            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-semibold text-brown">{t.password}</label>
              <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            </div>
            <ErrorLine text={error} />
            <button type="submit" disabled={pending} className={primary}>{pending ? t.signingIn : t.continue}</button>
          </form>
        )}

        {(step === "totp" || step === "fresh") && (
          <form onSubmit={submitTotp} noValidate className="space-y-4">
            <h1 className="font-head text-2xl font-bold text-brown">{step === "fresh" ? t.freshTitle : t.totpTitle}</h1>
            <p className="text-sm text-brown">{step === "fresh" ? t.freshHint : t.totpHint}</p>
            <div>
              <label htmlFor="totp" className="mb-1 block text-sm font-semibold text-brown">{t.totpLabel}</label>
              <input id="totp" name="totp" inputMode="text" autoComplete="one-time-code" autoFocus spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} className={`${input} font-mono tracking-widest`} />
            </div>
            <ErrorLine text={error} />
            <button type="submit" disabled={pending} className={primary}>{pending ? t.signingIn : t.verify}</button>
            <button type="button" onClick={reset} className={linkBtn}>{t.back}</button>
          </form>
        )}

        {step === "enrol-start" && (
          <div className="space-y-4">
            <h1 className="font-head text-2xl font-bold text-brown">{t.setupTitle}</h1>
            <p className="text-sm text-brown">{t.setupIntro}</p>
            <ErrorLine text={error} />
            <button type="button" onClick={beginEnrol} disabled={pending} className={primary}>{t.startSetup}</button>
            <button type="button" onClick={reset} className={linkBtn}>{t.back}</button>
          </div>
        )}

        {step === "enrol-confirm" && (
          <form onSubmit={confirmEnrol} noValidate className="space-y-4">
            <h1 className="font-head text-2xl font-bold text-brown">{t.setupTitle}</h1>
            <p className="text-sm text-brown">{t.setupIntro}</p>
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={t.qrAlt} width={220} height={220} className="mx-auto rounded-xl bg-white p-2" />
            )}
            <div>
              <span className="mb-1 block text-sm font-semibold text-brown">{t.secretLabel}</span>
              <div className="flex flex-wrap items-center gap-2">
                <code className="select-all break-all rounded-lg bg-cream-100 px-3 py-2 font-mono text-sm text-ink">{secret}</code>
                <CopyButton text={secret} />
              </div>
            </div>
            <div>
              <label htmlFor="first" className="mb-1 block text-sm font-semibold text-brown">{t.firstCode}</label>
              <input id="first" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${input} font-mono tracking-widest`} />
            </div>
            <ErrorLine text={error} />
            <button type="submit" disabled={pending} className={primary}>{t.confirmSetup}</button>
            <button type="button" onClick={reset} className={linkBtn}>{t.back}</button>
          </form>
        )}

        {step === "recovery" && <RecoveryCodes codes={recovery} onContinue={() => { setRecovery([]); go("fresh"); }} />}
      </div>
    </div>
  );
}

function ErrorLine({ text }: { text: string | null }) {
  return <p role="alert" className={text ? "rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-800" : "sr-only"}>{text}</p>;
}

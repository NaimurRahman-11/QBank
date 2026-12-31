import { useState } from 'react';
import { X, Phone, ArrowRight, ShieldCheck, CheckCircle2, Loader2, Info } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleLogin: () => Promise<{ error?: string }>;
  onSendOtp: (phone: string) => Promise<{ error?: string; normalized: string }>;
  onVerifyOtp: (phone: string, otp: string, fullName?: string) => Promise<{ error?: string }>;
}

export function AuthModal({
  open,
  onClose,
  onGoogleLogin,
  onSendOtp,
  onVerifyOtp,
}: AuthModalProps) {
  const [step, setStep] = useState<'input' | 'otp'>('input');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setError(null);
    setStep('input');
    setOtp('');
    onClose();
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    const res = await onGoogleLogin();
    setBusy(false);
    if (res.error) {
      setError(res.error);
    } else if (!isSupabaseConfigured) {
      resetAndClose();
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await onSendOtp(phone);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setNormalizedPhone(res.normalized);
    setStep('otp');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await onVerifyOtp(normalizedPhone || phone, otp, fullName);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    resetAndClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="surface-card w-full max-w-md overflow-hidden rounded-t-3xl shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
              লগইন বা নতুন অ্যাকাউন্ট
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              আপনার ব্যক্তিগত অগ্রগতি, বুকমার্ক ও দুর্বল অধ্যায় সংরক্ষণ করুন
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="বন্ধ করুন"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {!isSupabaseConfigured && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2.5 text-[11.5px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>ডেমো প্রিভিউ মোড:</strong> Supabase এখনো সংযুক্ত হয়নি। আপাতত Google বাটনে
                অ্যাডমিন প্রিভিউ এবং যেকোনো ৪+ সংখ্যার কোড (যেমন ১২৩৪৫৬) দিয়ে ফোন লগইন পরীক্ষা করতে
                পারবেন।
              </span>
            </div>
          )}

          {/* Google SSO Button */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>Google দিয়ে এক ক্লিকে প্রবেশ করুন</span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
            <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              অথবা মোবাইল নম্বর দিয়ে
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
          </div>

          {step === 'input' ? (
            <form onSubmit={handleSendOtp} className="space-y-3">
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  আপনার নাম (নতুন হলে)
                </label>
                <input
                  id="auth-fullname"
                  name="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="যেমন: নাঈমুর রহমান"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-800 focus:border-[#0D6E5E] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-phone"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  মোবাইল নম্বর (বাংলাদেশ)
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-phone"
                    name="phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 text-base text-slate-800 focus:border-[#0D6E5E] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D6E5E] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#095649] disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                <span>ওটিপি কোড পাঠান</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  <strong className="font-en">{normalizedPhone}</strong> নম্বরে ওটিপি পাঠানো হয়েছে।
                </span>
              </div>

              <div>
                <label
                  htmlFor="auth-otp"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  ৬ সংখ্যার ওটিপি কোড
                </label>
                <input
                  id="auth-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="font-mono-math min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.25em] text-slate-900 focus:border-[#0D6E5E] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D6E5E] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#095649] disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                <span>যাচাই করে প্রবেশ করুন</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('input');
                  setError(null);
                }}
                className="w-full py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400"
              >
                ← মোবাইল নম্বর পরিবর্তন করুন
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { X, Mail, Lock, User, LogIn, UserPlus, CheckCircle2, Loader2, Info } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleLogin: () => Promise<{ error?: string }>;
  onEmailLogin: (email: string, password: string) => Promise<{ error?: string }>;
  onEmailSignUp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ error?: string; message?: string }>;
}

export function AuthModal({
  open,
  onClose,
  onGoogleLogin,
  onEmailLogin,
  onEmailSignUp,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setError(null);
    setInfoMsg(null);
    setPassword('');
    onClose();
  };

  const handleGoogle = async () => {
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await onGoogleLogin();
    setBusy(false);
    if (res.error) {
      setError(res.error);
    } else if (!isSupabaseConfigured) {
      resetAndClose();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    if (mode === 'login') {
      const res = await onEmailLogin(email, password);
      setBusy(false);
      if (res.error) {
        setError(res.error);
      } else {
        resetAndClose();
      }
    } else {
      const res = await onEmailSignUp(fullName, email, password);
      setBusy(false);
      if (res.error) {
        setError(res.error);
      } else if (res.message) {
        setInfoMsg(res.message);
      } else {
        resetAndClose();
      }
    }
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
              {mode === 'login' ? 'লগইন করুন' : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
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
                <strong>কানেকশন বাকি:</strong> Vercel/লোকাল <code>.env</code> ফাইলে Supabase Key
                যোগ করলেই আসল Google SSO ও ইমেইল লগইন চালু হবে।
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

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
            <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              অথবা ইমেইল ও পাসওয়ার্ড দিয়ে
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
          </div>

          {/* Login / Sign Up Switcher */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMsg(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-white text-[#0D6E5E] shadow-xs dark:bg-slate-700 dark:text-emerald-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              লগইন
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setInfoMsg(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                mode === 'signup'
                  ? 'bg-white text-[#0D6E5E] shadow-xs dark:bg-slate-700 dark:text-emerald-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              নতুন অ্যাকাউন্ট
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  আপনার নাম
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-fullname"
                    name="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="যেমন: নাঈমুর রহমান"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 text-base text-slate-800 focus:border-[#0D6E5E] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                ইমেইল ঠিকানা
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="font-en min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 text-base text-slate-800 focus:border-[#0D6E5E] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="কমপক্ষে ৬ অক্ষর"
                  className="font-en min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3.5 text-base text-slate-800 focus:border-[#0D6E5E] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {error}
              </p>
            )}

            {infoMsg && (
              <div className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D6E5E] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#095649] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === 'login' ? (
                <LogIn className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>{mode === 'login' ? 'লগইন করুন' : 'অ্যাকাউন্ট তৈরি করুন'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

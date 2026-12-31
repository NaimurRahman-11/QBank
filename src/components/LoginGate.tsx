import { useState } from 'react';
import {
  Layers,
  Mail,
  Lock,
  User,
  LogIn,
  UserPlus,
  CheckCircle2,
  Loader2,
  Moon,
  Sun,
  BookOpenCheck,
  BookMarked,
  Sparkles,
} from 'lucide-react';

interface LoginGateProps {
  dark: boolean;
  initialError?: string | null;
  onToggleDark: () => void;
  onGoogleLogin: () => Promise<{ error?: string }>;
  onEmailLogin: (email: string, password: string) => Promise<{ error?: string }>;
  onEmailSignUp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ error?: string; message?: string }>;
}

export function LoginGate({
  dark,
  initialError = null,
  onToggleDark,
  onGoogleLogin,
  onEmailLogin,
  onEmailSignUp,
}: LoginGateProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    const res = await onGoogleLogin();
    setBusy(false);
    if (res.error) setError(res.error);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    if (mode === 'login') {
      const res = await onEmailLogin(email, password);
      setBusy(false);
      if (res.error) setError(res.error);
    } else {
      const res = await onEmailSignUp(fullName, email, password);
      setBusy(false);
      if (res.error) setError(res.error);
      else if (res.message) setInfoMsg(res.message);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#F4F8F7] via-white to-[#EEF4F3] px-4 py-10 dark:from-[#0A0F14] dark:via-[#0D1217] dark:to-[#0A1816]">
      {/* Subtle decorative glows */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-teal-500/10 blur-3xl" />

      {/* Theme Toggle */}
      <button
        type="button"
        onClick={onToggleDark}
        aria-label="থিম পরিবর্তন করুন"
        className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/90 text-slate-600 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200"
      >
        {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="relative z-10 grid w-full max-w-4xl items-center gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Left Brand Intro (no question content leaked!) */}
        <div className="text-center lg:text-left">
          <div className="inline-flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0D6E5E] to-[#11998E] text-white shadow-md">
              <Layers className="h-6 w-6" />
            </div>
            <div className="text-left">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                প্রশ্নল্যাব
              </h1>
              <p className="text-xs font-medium text-[#0D6E5E] dark:text-emerald-400">
                স্মার্ট বিসিএস ও সরকারি চাকরি প্রস্তুতি
              </p>
            </div>
          </div>

          <h2 className="mt-5 text-2xl font-bold leading-snug text-slate-900 sm:text-3xl dark:text-white">
            প্রবেশ করে শুরু করুন আপনার ব্যক্তিগত প্রশ্ন ব্যাংক ও অপশন বিশ্লেষণ
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            নিরাপদ ও ব্যক্তিগত প্রস্তুতি প্ল্যাটফর্ম—আপনার পড়া, ভুলের তালিকা, বুকমার্ক ও মডেল টেস্টের
            অগ্রগতি সবসময় আপনার অ্যাকাউন্টেই সংরক্ষিত থাকে।
          </p>

          <div className="mt-6 space-y-2.5 text-left text-xs font-medium text-slate-700 sm:text-sm dark:text-slate-300">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#0D6E5E] dark:bg-emerald-950/60 dark:text-emerald-300">
                <Sparkles className="h-4 w-4" />
              </span>
              <span>শুধু সঠিক উত্তর নয়—প্রতিটি অপশনের গভীর বাংলা বিশ্লেষণ</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#0D6E5E] dark:bg-emerald-950/60 dark:text-emerald-300">
                <BookMarked className="h-4 w-4" />
              </span>
              <span>অধ্যায়ভিত্তিক অনুশীলন ও পুনরাবৃত্ত প্রশ্নের স্মার্ট ট্র্যাকিং</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#0D6E5E] dark:bg-emerald-950/60 dark:text-emerald-300">
                <BookOpenCheck className="h-4 w-4" />
              </span>
              <span>টাইমড মডেল টেস্ট ও দুর্বল অধ্যায় রিভিশনের পরামর্শ</span>
            </div>
          </div>
        </div>

        {/* Right Login / Sign Up Card */}
        <div className="surface-card mx-auto w-full max-w-md rounded-3xl p-6 shadow-xl sm:p-7">
          <div className="mb-5 text-center">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'login' ? 'অ্যাকাউন্টে লগইন করুন' : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              মূল কনটেন্ট দেখতে অনুগ্রহ করে লগইন করুন
            </p>
          </div>

          <div className="space-y-4">
            {/* Google SSO Button */}
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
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

            <div className="relative flex items-center">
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
                    htmlFor="gate-fullname"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    আপনার নাম
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="gate-fullname"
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
                  htmlFor="gate-email"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  ইমেইল ঠিকানা
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="gate-email"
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
                  htmlFor="gate-password"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  পাসওয়ার্ড
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="gate-password"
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
    </div>
  );
}

import { useState, useMemo, useEffect } from 'react';
import {
  Shield,
  Users,
  UserPlus,
  Ban,
  CheckCircle2,
  Trash2,
  Search,
  AlertTriangle,
  X,
  ArrowLeft,
  Info,
  Mail,
  Phone,
  RefreshCw,
} from 'lucide-react';
import type { AppUserProfile, UserInvitation, UserRole } from '../hooks/useAuth';
import { toBanglaDigits } from '../data/exams';

interface AdminPanelProps {
  isSupabaseConfigured: boolean;
  currentUser: AppUserProfile | null;
  users: AppUserProfile[];
  invitations: UserInvitation[];
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onUpdateRole: (userId: string, role: UserRole) => Promise<void>;
  onToggleBlock: (userId: string) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onInviteUser: (fullName: string, contact: string, role: UserRole) => Promise<{ error?: string }>;
  onDeleteInvitation: (id: string) => Promise<void>;
}

const ROLE_LABELS: Record<UserRole, { bn: string; badge: string }> = {
  admin: {
    bn: 'অ্যাডমিন',
    badge: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200',
  },
  moderator: {
    bn: 'মডারেটর',
    badge: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200',
  },
  user: {
    bn: 'পরীক্ষার্থী',
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export function AdminPanel({
  isSupabaseConfigured,
  currentUser,
  users,
  invitations,
  onBack,
  onRefresh,
  onUpdateRole,
  onToggleBlock,
  onDeleteUser,
  onInviteUser,
  onDeleteInvitation,
}: AdminPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invName, setInvName] = useState('');
  const [invContact, setInvContact] = useState('');
  const [invRole, setInvRole] = useState<UserRole>('user');
  const [invError, setInvError] = useState<string | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<AppUserProfile | null>(null);
  const [confirmDeleteInvite, setConfirmDeleteInvite] = useState<UserInvitation | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Always load fresh user + live progress data when an admin opens the panel
  useEffect(() => {
    if (!isSupabaseConfigured || currentUser?.role !== 'admin') return;
    let active = true;
    setRefreshing(true);
    Promise.resolve(onRefresh())
      .catch(() => {})
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [isSupabaseConfigured, currentUser?.role, onRefresh]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (q) {
        const hay = `${u.fullName} ${u.email ?? ''} ${u.phone ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, statusFilter]);

  const activeCount = users.filter((u) => u.status === 'active').length;
  const blockedCount = users.filter((u) => u.status === 'blocked').length;

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvError(null);
    if (!invContact.trim()) {
      setInvError('ইমেইল অথবা মোবাইল নম্বর দিন।');
      return;
    }
    const res = await onInviteUser(invName, invContact, invRole);
    if (res.error) {
      setInvError(res.error);
      return;
    }
    setInvName('');
    setInvContact('');
    setInvRole('user');
    setInviteOpen(false);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const showRlsHint = isSupabaseConfigured && currentUser?.role !== 'admin';

  return (
    <div className="space-y-6">
      {showRlsHint && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>
            <strong>নিরাপত্তা নোট (Supabase RLS):</strong> এই প্যানেলটি সরাসরি URL দিয়ে খোলা গেলেও, প্রকৃত ইউজার তালিকা দেখতে বা পরিবর্তন করতে Supabase-এ <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px] dark:bg-amber-900/50">enable_realtime.sql</code> রান করে আপনার ইমেইলে <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px] dark:bg-amber-900/50">role = &apos;admin&apos;</code> সেট ও লগইন করা থাকতে হবে।
          </span>
        </div>
      )}

      {/* Admin Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-purple-900/15 bg-gradient-to-br from-slate-900 via-slate-800 to-[#0B4F43] p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
            <Shield className="h-6 w-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold sm:text-2xl">অ্যাডমিন প্যানেল</h1>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-semibold">
                {isSupabaseConfigured ? 'Supabase লাইভ' : 'ডেমো প্রিভিউ'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-200 sm:text-sm">
              ব্যবহারকারী ব্যবস্থাপনা, অ্যাক্সেস অনুমোদন, নতুন ইউজার ইনভাইট, ব্লক ও নিরাপদ মুছে ফেলা
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            প্রশ্ন ব্যাংকে ফিরুন
          </button>
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            <UserPlus className="h-4 w-4" />
            নতুন ইউজার ইনভাইট
          </button>
        </div>
      </div>

      {/* Supabase Info Banner when unconfigured */}
      {!isSupabaseConfigured && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-1 leading-relaxed">
            <p className="font-bold">Supabase সংযোগ বাকি আছে (বর্তমানে ডেমো ডেটায় চলছে)</p>
            <p>
              আসল Google SSO, ইমেইল লগইন ও ক্লাউড ডেটাবেস চালু করতে প্রজেক্টের{' '}
              <code className="font-mono-math rounded bg-amber-200/70 px-1 py-0.5 dark:bg-amber-900/60">
                supabase/schema.sql
              </code>{' '}
              আপনার Supabase প্রজেক্টে রান করুন এবং{' '}
              <code className="font-mono-math rounded bg-amber-200/70 px-1 py-0.5 dark:bg-amber-900/60">
                VITE_SUPABASE_URL
              </code>{' '}
              ও{' '}
              <code className="font-mono-math rounded bg-amber-200/70 px-1 py-0.5 dark:bg-amber-900/60">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              Vercel Environment Variables-এ যোগ করুন।
            </p>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">মোট ব্যবহারকারী</p>
          <p className="bn-num mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {toBanglaDigits(users.length)}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">সক্রিয়</p>
          <p className="bn-num mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {toBanglaDigits(activeCount)}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">ব্লককৃত</p>
          <p className="bn-num mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {toBanglaDigits(blockedCount)}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">আমন্ত্রণ পাঠানো</p>
          <p className="bn-num mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
            {toBanglaDigits(invitations.length)}
          </p>
        </div>
      </div>

      {/* Users Management Card */}
      <div className="surface-card overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#0D6E5E] dark:text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              বর্তমান ব্যবহারকারী তালিকা
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-user-search"
                name="userSearch"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম, ইমেইল বা ফোন..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-800 focus:border-[#0D6E5E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              id="admin-status-filter"
              name="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'blocked')}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">সব অবস্থা</option>
              <option value="active">সক্রিয়</option>
              <option value="blocked">ব্লককৃত</option>
            </select>

            {isSupabaseConfigured && (
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                title="রিফ্রেশ করুন"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">ব্যবহারকারী</th>
                <th className="px-4 py-3">যোগাযোগ</th>
                <th className="px-4 py-3">অগ্রগতি</th>
                <th className="px-4 py-3">অ্যাক্সেস / রোল</th>
                <th className="px-4 py-3">অবস্থা</th>
                <th className="px-4 py-3 text-right">পদক্ষেপ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-[#0D6E5E] dark:bg-emerald-900/60 dark:text-emerald-200">
                        {u.fullName.charAt(0)}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{u.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          {u.provider === 'google' ? 'Google SSO' : 'ইমেইল লগইন'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="font-en px-4 py-3 text-slate-600 dark:text-slate-300">
                    {u.email && <p>{u.email}</p>}
                    {u.phone && <p className="text-[11px] text-slate-500">{u.phone}</p>}
                  </td>
                  <td className="bn-num px-4 py-3 text-slate-600 dark:text-slate-300">
                    পড়া {toBanglaDigits(u.questionsRead)} • অনুশীলন{' '}
                    {toBanglaDigits(u.questionsAttempted)} ({toBanglaDigits(u.accuracyPct)}%)
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`${u.fullName} রোল পরিবর্তন`}
                      value={u.role}
                      onChange={(e) => onUpdateRole(u.id, e.target.value as UserRole)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="user">পরীক্ষার্থী</option>
                      <option value="moderator">মডারেটর</option>
                      <option value="admin">অ্যাডমিন</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {u.status === 'blocked' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        <Ban className="h-3 w-3" /> ব্লককৃত
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> সক্রিয়
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleBlock(u.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          u.status === 'blocked'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {u.status === 'blocked' ? 'আনব্লক' : 'ব্লক'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTarget(u)}
                        title="মুছে ফেলুন"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
          {filteredUsers.map((u) => (
            <div key={u.id} className="space-y-2.5 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-[#0D6E5E] dark:bg-emerald-900/60 dark:text-emerald-200">
                    {u.fullName.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{u.fullName}</p>
                    <p className="font-en text-xs text-slate-500">{u.email || u.phone}</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${ROLE_LABELS[u.role].badge}`}
                >
                  {ROLE_LABELS[u.role].bn}
                </span>
              </div>
              <div className="bn-num flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  পড়া {toBanglaDigits(u.questionsRead)} • সঠিকতা {toBanglaDigits(u.accuracyPct)}%
                </span>
                <span className={u.status === 'blocked' ? 'font-bold text-rose-600' : 'font-bold text-emerald-600'}>
                  {u.status === 'blocked' ? 'ব্লককৃত' : 'সক্রিয়'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`${u.fullName} রোল`}
                  value={u.role}
                  onChange={(e) => onUpdateRole(u.id, e.target.value as UserRole)}
                  className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="user">পরীক্ষার্থী</option>
                  <option value="moderator">মডারেটর</option>
                  <option value="admin">অ্যাডমিন</option>
                </select>
                <button
                  type="button"
                  onClick={() => onToggleBlock(u.id)}
                  className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition ${
                    u.status === 'blocked'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  }`}
                >
                  {u.status === 'blocked' ? 'আনব্লক' : 'ব্লক'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTarget(u)}
                  aria-label="মুছে ফেলুন"
                  className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-rose-200 text-rose-600 dark:border-rose-800"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="surface-card rounded-2xl p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            আমন্ত্রিত ব্যবহারকারী ({toBanglaDigits(invitations.length)})
          </h3>
          <div className="space-y-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex items-center gap-2.5">
                  {inv.contactType === 'email' ? (
                    <Mail className="h-4 w-4 text-blue-500" />
                  ) : (
                    <Phone className="h-4 w-4 text-emerald-500" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{inv.fullName}</p>
                    <p className="font-en text-slate-500">{inv.contact}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${ROLE_LABELS[inv.role].badge}`}>
                    {ROLE_LABELS[inv.role].bn}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteInvite(inv)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    title="আমন্ত্রণ বাতিল করুন"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INVITE USER MODAL */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-card w-full max-w-md rounded-t-3xl p-5 shadow-2xl sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                নতুন ব্যবহারকারী ইনভাইট করুন
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleInviteSubmit} className="space-y-3">
              <div>
                <label htmlFor="inv-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  নাম
                </label>
                <input
                  id="inv-name"
                  name="invName"
                  type="text"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="যেমন: রাফিউজ্জামান"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="inv-contact" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  ইমেইল অথবা মোবাইল নম্বর
                </label>
                <input
                  id="inv-contact"
                  name="invContact"
                  type="text"
                  required
                  value={invContact}
                  onChange={(e) => setInvContact(e.target.value)}
                  placeholder="email@gmail.com অথবা 017XXXXXXXX"
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="inv-role" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  অ্যাক্সেস রোল
                </label>
                <select
                  id="inv-role"
                  name="invRole"
                  value={invRole}
                  onChange={(e) => setInvRole(e.target.value as UserRole)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="user">পরীক্ষার্থী (সাধারণ অ্যাক্সেস)</option>
                  <option value="moderator">মডারেটর (রিভিউ অ্যাক্সেস)</option>
                  <option value="admin">অ্যাডমিন (পূর্ণ অ্যাক্সেস)</option>
                </select>
              </div>
              {invError && <p className="text-xs font-medium text-rose-600">{invError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0D6E5E] px-4 py-2 text-xs font-bold text-white hover:bg-[#095649]"
                >
                  আমন্ত্রণ পাঠান
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE USER CONFIRMATION ALERT MODAL */}
      {confirmDeleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="surface-card w-full max-w-sm rounded-2xl p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              আপনি কি নিশ্চিতভাবে মুছে ফেলতে চান?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <strong>{confirmDeleteTarget.fullName}</strong> (
              {confirmDeleteTarget.email || confirmDeleteTarget.phone})-এর অ্যাকাউন্ট ও সকল অনুশীলন
              তথ্য স্থায়ীভাবে মুছে যাবে। এই কাজটি আর ফিরিয়ে আনা যাবে না।
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                বাতিল করুন
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteUser(confirmDeleteTarget.id);
                  setConfirmDeleteTarget(null);
                }}
                className="min-h-[42px] rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE INVITE CONFIRMATION ALERT MODAL */}
      {confirmDeleteInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="surface-card w-full max-w-sm rounded-2xl p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              আমন্ত্রণ বাতিল করবেন?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              <strong>{confirmDeleteInvite.fullName}</strong> ({confirmDeleteInvite.contact})-এর
              পেন্ডিং আমন্ত্রণটি মুছে ফেলা হবে।
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteInvite(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                ফিরে যান
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteInvitation(confirmDeleteInvite.id);
                  setConfirmDeleteInvite(null);
                }}
                className="min-h-[42px] rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700"
              >
                হ্যাঁ, বাতিল করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

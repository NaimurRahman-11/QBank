import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { UserProgressState } from '../types/question';

export type UserRole = 'user' | 'moderator' | 'admin';
export type UserStatus = 'active' | 'blocked' | 'invited';

export interface AppUserProfile {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  provider: 'google' | 'phone' | 'email';
  questionsRead: number;
  questionsAttempted: number;
  accuracyPct: number;
  examsTaken: number;
  lastActiveAt: string;
  createdAt: string;
}

export interface UserInvitation {
  id: string;
  fullName: string;
  contact: string;
  contactType: 'email' | 'phone';
  role: UserRole;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
}

const DEMO_USERS_KEY = 'proshnolab_demo_users_v1';
const DEMO_INVITES_KEY = 'proshnolab_demo_invites_v1';
const DEMO_SESSION_KEY = 'proshnolab_demo_session_v1';

const SEED_DEMO_USERS: AppUserProfile[] = [
  {
    id: 'demo-admin-1',
    fullName: 'নাঈমুর রহমান (অ্যাডমিন)',
    email: 'naimur@proshnolab.bd',
    phone: '+8801711000001',
    avatarUrl: null,
    role: 'admin',
    status: 'active',
    provider: 'google',
    questionsRead: 100,
    questionsAttempted: 92,
    accuracyPct: 86,
    examsTaken: 6,
    lastActiveAt: new Date().toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
  },
  {
    id: 'demo-user-2',
    fullName: 'তানজিনা আক্তার',
    email: 'tanjina.bcs@gmail.com',
    phone: '+8801812345678',
    avatarUrl: null,
    role: 'user',
    status: 'active',
    provider: 'google',
    questionsRead: 245,
    questionsAttempted: 180,
    accuracyPct: 74,
    examsTaken: 4,
    lastActiveAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
  },
  {
    id: 'demo-user-3',
    fullName: 'মাহমুদুল হাসান',
    email: null,
    phone: '+8801911223344',
    avatarUrl: null,
    role: 'moderator',
    status: 'active',
    provider: 'phone',
    questionsRead: 410,
    questionsAttempted: 312,
    accuracyPct: 81,
    examsTaken: 9,
    lastActiveAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 21).toISOString(),
  },
  {
    id: 'demo-user-4',
    fullName: 'সাব্বির আহমেদ',
    email: null,
    phone: '+8801611998877',
    avatarUrl: null,
    role: 'user',
    status: 'blocked',
    provider: 'phone',
    questionsRead: 32,
    questionsAttempted: 18,
    accuracyPct: 44,
    examsTaken: 1,
    lastActiveAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 9).toISOString(),
  },
];

export function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('880') && digits.length === 13) return `+${digits}`;
  if (digits.startsWith('01') && digits.length === 11) return `+88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `+880${digits}`;
  return raw.startsWith('+') ? raw : `+${digits}`;
}

export function useAuth(
  progress: UserProgressState,
  onHydrateProgress?: (remote: Partial<UserProgressState>) => void
) {
  const [currentUser, setCurrentUser] = useState<AppUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);
  const [users, setUsers] = useState<AppUserProfile[]>([]);
  const [invitations, setInvitations] = useState<UserInvitation[]>([]);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');

  // --- Load Demo state when Supabase isn't configured ---
  useEffect(() => {
    if (isSupabaseConfigured) return;
    try {
      const savedUsers = localStorage.getItem(DEMO_USERS_KEY);
      const parsedUsers: AppUserProfile[] = savedUsers ? JSON.parse(savedUsers) : SEED_DEMO_USERS;
      setUsers(parsedUsers);
      if (!savedUsers) localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(SEED_DEMO_USERS));

      const savedInv = localStorage.getItem(DEMO_INVITES_KEY);
      if (savedInv) setInvitations(JSON.parse(savedInv));

      const sessId = localStorage.getItem(DEMO_SESSION_KEY);
      if (sessId) {
        const match = parsedUsers.find((u) => u.id === sessId);
        if (match) setCurrentUser(match);
      }
    } catch {
      setUsers(SEED_DEMO_USERS);
    }
    setAuthLoading(false);
  }, []);

  // Persist demo users & invitations
  const saveDemoUsers = useCallback((next: AppUserProfile[]) => {
    setUsers(next);
    try {
      localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const saveDemoInvites = useCallback((next: UserInvitation[]) => {
    setInvitations(next);
    try {
      localStorage.setItem(DEMO_INVITES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  // --- Real Supabase Session Hydration ---
  const mapRowToProfile = (row: Record<string, unknown>): AppUserProfile => ({
    id: String(row.id),
    fullName: String(row.full_name ?? 'পরীক্ষার্থী'),
    email: row.email ? String(row.email) : null,
    phone: row.phone ? String(row.phone) : null,
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    role: (row.role as UserRole) ?? 'user',
    status: (row.status as UserStatus) ?? 'active',
    provider: (row.provider as 'google' | 'phone' | 'email') ?? 'phone',
    questionsRead: Number(row.questions_read ?? 0),
    questionsAttempted: Number(row.questions_attempted ?? 0),
    accuracyPct: Number(row.accuracy_pct ?? 0),
    examsTaken: Number(row.exams_taken ?? 0),
    lastActiveAt: String(row.last_active_at ?? new Date().toISOString()),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  });

  const refreshAdminData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const [{ data: profs }, { data: invs }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('user_invitations').select('*').order('created_at', { ascending: false }),
    ]);
    if (profs) setUsers(profs.map(mapRowToProfile));
    if (invs) {
      setInvitations(
        invs.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          fullName: String(r.full_name ?? ''),
          contact: String(r.contact ?? ''),
          contactType: (r.contact_type as 'email' | 'phone') ?? 'email',
          role: (r.role as UserRole) ?? 'user',
          status: (r.status as 'pending' | 'accepted' | 'revoked') ?? 'pending',
          createdAt: String(r.created_at ?? new Date().toISOString()),
        }))
      );
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;

    // Surface any OAuth error returned in the redirect URL
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const errDesc =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');
      if (errDesc && active) {
        setAuthError(decodeURIComponent(errDesc.replace(/\+/g, ' ')));
      }
    } catch {
      // ignore URL parse errors
    }

    const buildFallbackProfile = (authUser: {
      id: string;
      email?: string | null;
      phone?: string | null;
      user_metadata?: Record<string, unknown>;
      app_metadata?: Record<string, unknown>;
      created_at?: string;
    }): AppUserProfile => ({
      id: authUser.id,
      fullName: String(
        authUser.user_metadata?.full_name ??
          authUser.user_metadata?.name ??
          authUser.email?.split('@')[0] ??
          'পরীক্ষার্থী'
      ),
      email: authUser.email ?? null,
      phone: authUser.phone ?? null,
      avatarUrl: authUser.user_metadata?.avatar_url
        ? String(authUser.user_metadata.avatar_url)
        : null,
      role: 'user',
      status: 'active',
      provider: authUser.app_metadata?.provider === 'google' ? 'google' : 'email',
      questionsRead: 0,
      questionsAttempted: 0,
      accuracyPct: 0,
      examsTaken: 0,
      lastActiveAt: new Date().toISOString(),
      createdAt: authUser.created_at ?? new Date().toISOString(),
    });

    const loadSession = async (
      authUser: {
        id: string;
        email?: string | null;
        phone?: string | null;
        user_metadata?: Record<string, unknown>;
        app_metadata?: Record<string, unknown>;
        created_at?: string;
      } | null
    ) => {
      if (!authUser) {
        if (active) {
          setCurrentUser(null);
          setAuthLoading(false);
        }
        return;
      }

      // Immediately let the authenticated user into the homepage!
      const fallback = buildFallbackProfile(authUser);
      if (active) {
        setAuthError(null);
        setCurrentUser((prev) => (prev && prev.id === authUser.id ? prev : fallback));
        setAuthLoading(false);
      }

      // Clean OAuth tokens / PKCE ?code= from URL once session is established
      try {
        const hasOAuthParams =
          window.location.search.includes('code=') ||
          window.location.hash.includes('access_token=');
        if (hasOAuthParams) {
          const cleanPath =
            window.location.pathname === '/admin' ? '/admin' : '/';
          window.history.replaceState({}, '', cleanPath);
        }
      } catch {
        // ignore
      }

      // Hydrate profile from public.profiles (never block login if RLS/row is missing)
      try {
        const { data: profileRow, error: profileErr } = await supabase!
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        if (profileRow && active) {
          const mapped = mapRowToProfile(profileRow);
          setCurrentUser(mapped);
          if (mapped.role === 'admin') {
            refreshAdminData().catch(() => {});
          }
        } else if (!profileRow && !profileErr) {
          // Row didn't exist yet (e.g. signed in before trigger ran) — try creating it
          await supabase!.from('profiles').upsert({
            id: authUser.id,
            full_name: fallback.fullName,
            email: fallback.email,
            phone: fallback.phone,
            avatar_url: fallback.avatarUrl,
            provider: fallback.provider,
          });
        }
      } catch {
        // Keep fallback profile so user stays logged in smoothly
      }

      // Hydrate cloud progress silently
      try {
        const { data: progRow } = await supabase!
          .from('user_progress')
          .select('*')
          .eq('user_id', authUser.id)
          .maybeSingle();
        if (progRow && onHydrateProgress && active) {
          onHydrateProgress({
            answers: progRow.answers ?? {},
            readIds: progRow.read_ids ?? [],
            bookmarks: progRow.bookmarks ?? [],
            notes: progRow.notes ?? {},
            feedback: progRow.feedback ?? [],
            examHistory: progRow.exam_history ?? [],
          });
        }
      } catch {
        // Ignore progress hydration error — local progress remains intact
      }
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      loadSession(session?.user ?? null);
    });

    supabase.auth.getSession().then(({ data }) => {
      // Only settle loading if we have a user OR there's no pending PKCE code exchange
      const pendingCode = window.location.search.includes('code=');
      if (data.session?.user || !pendingCode) {
        loadSession(data.session?.user ?? null);
      }
    });

    // Safety timeout so loading spinner can never hang forever
    const fallbackTimer = window.setTimeout(() => {
      if (active) setAuthLoading(false);
    }, 5000);

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      sub.subscription.unsubscribe();
    };
  }, [refreshAdminData, onHydrateProgress]);

  // --- Auto-sync progress (debounced) when signed in ---
  useEffect(() => {
    if (!currentUser || currentUser.status === 'blocked') return;
    const answeredList = Object.values(progress.answers);
    const attempted = answeredList.length;
    const correct = answeredList.filter((a) => a.isCorrect).length;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

    if (!isSupabaseConfigured || !supabase) {
      // Update demo user's own progress stats locally
      setUsers((prev) => {
        const next = prev.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                questionsRead: progress.readIds.length,
                questionsAttempted: attempted,
                accuracyPct: accuracy,
                examsTaken: progress.examHistory.length,
                lastActiveAt: new Date().toISOString(),
              }
            : u
        );
        try {
          localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      return;
    }

    const timer = window.setTimeout(async () => {
      setSyncStatus('syncing');
      const { error } = await supabase!.from('user_progress').upsert({
        user_id: currentUser.id,
        answers: progress.answers,
        read_ids: progress.readIds,
        bookmarks: progress.bookmarks,
        notes: progress.notes,
        feedback: progress.feedback,
        exam_history: progress.examHistory,
        updated_at: new Date().toISOString(),
      });
      await supabase!
        .from('profiles')
        .update({
          questions_read: progress.readIds.length,
          questions_attempted: attempted,
          accuracy_pct: accuracy,
          exams_taken: progress.examHistory.length,
          last_active_at: new Date().toISOString(),
        })
        .eq('id', currentUser.id);
      setSyncStatus(error ? 'error' : 'synced');
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [progress, currentUser]);

  // --- Auth Actions ---
  const signInWithGoogle = async (): Promise<{ error?: string }> => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      return error ? { error: error.message } : {};
    }
    // Demo mode instant sign-in as Admin preview
    const admin = users.find((u) => u.role === 'admin') ?? SEED_DEMO_USERS[0];
    setCurrentUser(admin);
    localStorage.setItem(DEMO_SESSION_KEY, admin.id);
    return {};
  };

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<{ error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      return { error: 'সঠিক ইমেইল ঠিকানা দিন।' };
    }
    if (password.length < 6) {
      return { error: 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।' };
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      return error ? { error: error.message } : {};
    }
    // Demo mode sign-in
    const existing = users.find((u) => u.email?.toLowerCase() === cleanEmail);
    if (!existing) {
      return { error: 'এই ইমেইলে কোনো ডেমো অ্যাকাউন্ট নেই — ‘নতুন অ্যাকাউন্ট’ ট্যাবে সাইন আপ করুন।' };
    }
    if (existing.status === 'blocked') {
      return { error: 'এই অ্যাকাউন্টটি অ্যাডমিন কর্তৃক ব্লক করা হয়েছে।' };
    }
    setCurrentUser(existing);
    localStorage.setItem(DEMO_SESSION_KEY, existing.id);
    return {};
  };

  const signUpWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<{ error?: string; message?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName.trim()) {
      return { error: 'অনুগ্রহ করে আপনার নাম লিখুন।' };
    }
    if (!cleanEmail.includes('@')) {
      return { error: 'সঠিক ইমেইল ঠিকানা দিন।' };
    }
    if (password.length < 6) {
      return { error: 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।' };
    }
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: fullName.trim() },
        },
      });
      if (error) return { error: error.message };
      if (!data.session) {
        return {
          message: 'আপনার ইমেইলে একটি নিশ্চিতকরণ লিংক পাঠানো হয়েছে। ইমেইল যাচাই করে লগইন করুন।',
        };
      }
      return {};
    }
    // Demo mode sign-up
    const exists = users.some((u) => u.email?.toLowerCase() === cleanEmail);
    if (exists) {
      return { error: 'এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা হয়েছে—লগইন করুন।' };
    }
    const created: AppUserProfile = {
      id: `demo-${Date.now()}`,
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: null,
      avatarUrl: null,
      role: 'user',
      status: 'active',
      provider: 'email',
      questionsRead: progress.readIds.length,
      questionsAttempted: Object.keys(progress.answers).length,
      accuracyPct: 0,
      examsTaken: progress.examHistory.length,
      lastActiveAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    saveDemoUsers([created, ...users]);
    setCurrentUser(created);
    localStorage.setItem(DEMO_SESSION_KEY, created.id);
    return {};
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
    setCurrentUser(null);
  };

  // --- Admin CRUD Actions ---
  const updateUserRole = async (userId: string, role: UserRole) => {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('profiles').update({ role }).eq('id', userId);
      await refreshAdminData();
      return;
    }
    const next = users.map((u) => (u.id === userId ? { ...u, role } : u));
    saveDemoUsers(next);
    if (currentUser?.id === userId) setCurrentUser({ ...currentUser, role });
  };

  const toggleBlockUser = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus: UserStatus = target.status === 'blocked' ? 'active' : 'blocked';
    if (isSupabaseConfigured && supabase) {
      await supabase.from('profiles').update({ status: nextStatus }).eq('id', userId);
      await refreshAdminData();
      return;
    }
    const next = users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u));
    saveDemoUsers(next);
    if (currentUser?.id === userId) setCurrentUser({ ...currentUser, status: nextStatus });
  };

  const deleteUser = async (userId: string) => {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('profiles').delete().eq('id', userId);
      await refreshAdminData();
      return;
    }
    saveDemoUsers(users.filter((u) => u.id !== userId));
    if (currentUser?.id === userId) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      setCurrentUser(null);
    }
  };

  const inviteUser = async (
    fullName: string,
    contact: string,
    role: UserRole
  ): Promise<{ error?: string }> => {
    const trimmed = contact.trim();
    const isEmail = trimmed.includes('@');
    const cleanContact = isEmail ? trimmed.toLowerCase() : normalizeBdPhone(trimmed);
    const contactType: 'email' | 'phone' = isEmail ? 'email' : 'phone';

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('user_invitations').insert({
        full_name: fullName.trim() || 'আমন্ত্রিত পরীক্ষার্থী',
        contact: cleanContact,
        contact_type: contactType,
        role,
        invited_by: currentUser?.id ?? null,
      });
      if (error) return { error: error.message };
      await refreshAdminData();
      return {};
    }

    const exists = invitations.some((i) => i.contact === cleanContact);
    if (exists) return { error: 'এই ইমেইল বা ফোন নম্বরে ইতিমধ্যে আমন্ত্রণ পাঠানো হয়েছে।' };

    const inv: UserInvitation = {
      id: `inv-${Date.now()}`,
      fullName: fullName.trim() || 'আমন্ত্রিত পরীক্ষার্থী',
      contact: cleanContact,
      contactType,
      role,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    saveDemoInvites([inv, ...invitations]);
    return {};
  };

  const deleteInvitation = async (id: string) => {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('user_invitations').delete().eq('id', id);
      await refreshAdminData();
      return;
    }
    saveDemoInvites(invitations.filter((i) => i.id !== id));
  };

  return {
    isSupabaseConfigured,
    currentUser,
    authLoading,
    authError,
    syncStatus,
    users,
    invitations,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    updateUserRole,
    toggleBlockUser,
    deleteUser,
    inviteUser,
    deleteInvitation,
    refreshAdminData,
  };
}

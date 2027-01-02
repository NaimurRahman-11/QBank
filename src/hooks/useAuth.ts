import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { UserProgressState } from '../types/question';
import {
  PROGRESS_OWNER_KEY,
  mergeProgressStates,
  normalizeRemoteProgress,
  type HydrateMode,
} from './useLocalStorage';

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
const PROGRESS_DIRTY_KEY = 'proshnolab_progress_dirty_v1';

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

function progressSignature(p: UserProgressState): string {
  return JSON.stringify({
    answers: p.answers,
    readIds: p.readIds,
    bookmarks: p.bookmarks,
    notes: p.notes,
    feedback: p.feedback,
    examHistory: p.examHistory,
  });
}

function rowToProgress(row: Record<string, unknown>): UserProgressState {
  return normalizeRemoteProgress({
    answers: (row.answers as UserProgressState['answers']) ?? {},
    readIds: (row.read_ids as string[]) ?? [],
    bookmarks: (row.bookmarks as string[]) ?? [],
    notes: (row.notes as Record<string, string>) ?? {},
    feedback: (row.feedback as UserProgressState['feedback']) ?? [],
    examHistory: (row.exam_history as UserProgressState['examHistory']) ?? [],
  });
}

function isProgressEmpty(p: UserProgressState): boolean {
  return (
    Object.keys(p.answers).length === 0 &&
    p.readIds.length === 0 &&
    p.bookmarks.length === 0 &&
    Object.keys(p.notes).length === 0 &&
    p.feedback.length === 0 &&
    p.examHistory.length === 0
  );
}

export function useAuth(
  progress: UserProgressState,
  onHydrateProgress?: (remote: Partial<UserProgressState>, mode?: HydrateMode) => void,
  onClearLocalProgress?: () => void
) {
  const [currentUser, setCurrentUser] = useState<AppUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);
  const [users, setUsers] = useState<AppUserProfile[]>([]);
  const [invitations, setInvitations] = useState<UserInvitation[]>([]);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [isRealtimeLive, setIsRealtimeLive] = useState(false);

  // Refs to keep realtime sync race-free and echo-free
  const progressRef = useRef<UserProgressState>(progress);
  const onHydrateRef = useRef(onHydrateProgress);
  const onClearRef = useRef(onClearLocalProgress);
  const activeUserIdRef = useRef<string | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);
  const lastRemoteUpdatedAtRef = useRef<string | null>(null);
  const lastUploadedSigRef = useRef<string>('');
  const suppressNextUploadRef = useRef(false);
  const pendingUploadRef = useRef(false);
  const uploadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  useEffect(() => {
    onHydrateRef.current = onHydrateProgress;
  }, [onHydrateProgress]);
  useEffect(() => {
    onClearRef.current = onClearLocalProgress;
  }, [onClearLocalProgress]);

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

  const summarizeProgressRow = (row: Record<string, unknown>) => {
    const rawAnswers =
      row.answers && typeof row.answers === 'object' && !Array.isArray(row.answers)
        ? (row.answers as Record<string, { isCorrect?: boolean }>)
        : {};
    const rawReadIds = Array.isArray(row.read_ids)
      ? row.read_ids.filter((id): id is string => typeof id === 'string')
      : [];
    const rawHistory = Array.isArray(row.exam_history) ? row.exam_history : [];
    const answerKeys = Object.keys(rawAnswers);
    const readSet = new Set<string>([...rawReadIds, ...answerKeys]);
    const attempted = answerKeys.length;
    const correct = Object.values(rawAnswers).filter((a) => Boolean(a?.isCorrect)).length;
    const accuracyPct = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return {
      questionsRead: readSet.size,
      questionsAttempted: attempted,
      accuracyPct,
      examsTaken: rawHistory.length,
      lastActiveAt: row.updated_at ? String(row.updated_at) : null,
    };
  };

  const refreshAdminData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const [
      { data: profs, error: profErr },
      { data: invs, error: invErr },
      { data: progs, error: progErr },
    ] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('user_invitations').select('*').order('created_at', { ascending: false }),
      supabase.from('user_progress').select('user_id, answers, read_ids, exam_history, updated_at'),
    ]);

    if (profErr) console.warn('[ProshnoLab Admin] profiles fetch failed:', profErr.code, profErr.message);
    if (invErr) console.warn('[ProshnoLab Admin] invitations fetch failed:', invErr.code, invErr.message);
    if (progErr) console.warn('[ProshnoLab Admin] user_progress fetch failed:', progErr.code, progErr.message);

    const progressByUser = new Map<
      string,
      ReturnType<typeof summarizeProgressRow>
    >();
    if (progs) {
      for (const row of progs as Record<string, unknown>[]) {
        const uid = row.user_id ? String(row.user_id) : '';
        if (uid) progressByUser.set(uid, summarizeProgressRow(row));
      }
    }

    if (profs) {
      setUsers(
        profs.map((row) => {
          const base = mapRowToProfile(row);
          const live = progressByUser.get(base.id);
          if (!live) return base;
          return {
            ...base,
            questionsRead: live.questionsRead,
            questionsAttempted: live.questionsAttempted,
            accuracyPct: live.accuracyPct,
            examsTaken: live.examsTaken,
            lastActiveAt: live.lastActiveAt ?? base.lastActiveAt,
          };
        })
      );
    }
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

  // --- Core Cloud Upload helper ---
  const pushProgressToCloud = useCallback(async (userId: string, snapshot: UserProgressState) => {
    if (!isSupabaseConfigured || !supabase) return false;
    const sig = progressSignature(snapshot);
    const answeredList = Object.values(snapshot.answers);
    const attempted = answeredList.length;
    const correct = answeredList.filter((a) => a.isCorrect).length;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

    setSyncStatus('syncing');
    pendingUploadRef.current = false;

    try {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('user_progress')
        .upsert(
          {
            user_id: userId,
            answers: snapshot.answers,
            read_ids: snapshot.readIds,
            bookmarks: snapshot.bookmarks,
            notes: snapshot.notes,
            feedback: snapshot.feedback,
            exam_history: snapshot.examHistory,
            updated_at: nowIso,
          },
          { onConflict: 'user_id' }
        )
        .select('updated_at')
        .single();

      if (error) {
        console.warn('[ProshnoLab Sync] Upload failed:', error.code, error.message);
        setSyncStatus('error');
        return false;
      }

      if (data?.updated_at) {
        lastRemoteUpdatedAtRef.current = String(data.updated_at);
      }
      lastUploadedSigRef.current = sig;
      try {
        localStorage.removeItem(PROGRESS_DIRTY_KEY);
      } catch {
        // ignore
      }

      // Update summary stats on profiles (best effort — admin panel also reads live user_progress directly)
      const readSetCount = new Set<string>([
        ...snapshot.readIds,
        ...Object.keys(snapshot.answers),
      ]).size;
      supabase
        .from('profiles')
        .update({
          questions_read: readSetCount,
          questions_attempted: attempted,
          accuracy_pct: accuracy,
          exams_taken: snapshot.examHistory.length,
          last_active_at: nowIso,
        })
        .eq('id', userId)
        .then(({ error: profUpdateErr }) => {
          if (profUpdateErr) {
            console.warn(
              '[ProshnoLab Sync] Profile summary update failed:',
              profUpdateErr.code,
              profUpdateErr.message
            );
          }
        });

      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                questionsRead: readSetCount,
                questionsAttempted: attempted,
                accuracyPct: accuracy,
                examsTaken: snapshot.examHistory.length,
                lastActiveAt: nowIso,
              }
            : u
        )
      );

      setSyncStatus('synced');
      return true;
    } catch {
      setSyncStatus('error');
      return false;
    }
  }, []);

  // --- Core Cloud Apply helper (for Realtime events & pull refreshes) ---
  const applyRemoteRow = useCallback(
    (userId: string, row: Record<string, unknown>, isInitial: boolean) => {
      const remoteUpdatedAt = row.updated_at ? String(row.updated_at) : null;
      const remoteProg = rowToProgress(row);
      const remoteSig = progressSignature(remoteProg);

      // Ignore stale / echo updates when already hydrated
      if (!isInitial) {
        if (pendingUploadRef.current) {
          // Local edits are waiting to be pushed — skip clobbering them
          return;
        }
        if (remoteSig === lastUploadedSigRef.current) {
          if (remoteUpdatedAt) lastRemoteUpdatedAtRef.current = remoteUpdatedAt;
          return;
        }
        if (
          remoteUpdatedAt &&
          lastRemoteUpdatedAtRef.current &&
          new Date(remoteUpdatedAt).getTime() <= new Date(lastRemoteUpdatedAtRef.current).getTime()
        ) {
          return;
        }
      }

      let storedOwner: string | null = null;
      let isDirtyOffline = false;
      try {
        storedOwner = localStorage.getItem(PROGRESS_OWNER_KEY);
        isDirtyOffline = localStorage.getItem(PROGRESS_DIRTY_KEY) === '1';
      } catch {
        // ignore
      }

      const localProg = progressRef.current;

      if (isInitial) {
        const sameOwner = storedOwner === userId;
        const firstUpgradeWithLocal = !storedOwner && !isProgressEmpty(localProg);
        const shouldMerge =
          (sameOwner && isDirtyOffline && !isProgressEmpty(localProg)) ||
          firstUpgradeWithLocal;
        const nextProg = shouldMerge ? mergeProgressStates(localProg, remoteProg) : remoteProg;
        const nextSig = progressSignature(nextProg);

        suppressNextUploadRef.current = true;
        lastUploadedSigRef.current = nextSig;
        if (remoteUpdatedAt) lastRemoteUpdatedAtRef.current = remoteUpdatedAt;
        try {
          localStorage.setItem(PROGRESS_OWNER_KEY, userId);
          if (!shouldMerge) localStorage.removeItem(PROGRESS_DIRTY_KEY);
        } catch {
          // ignore
        }
        hydratedUserIdRef.current = userId;
        onHydrateRef.current?.(nextProg, 'replace');
        setSyncStatus('synced');

        // If local same-user progress had unsynced offline edits, push the merged state up immediately
        if (shouldMerge && nextSig !== remoteSig) {
          pushProgressToCloud(userId, nextProg);
        }
      } else {
        // Live remote change from another device — replace cleanly so unreads/unbookmarks/deletes sync too!
        suppressNextUploadRef.current = true;
        lastUploadedSigRef.current = remoteSig;
        if (remoteUpdatedAt) lastRemoteUpdatedAtRef.current = remoteUpdatedAt;
        onHydrateRef.current?.(remoteProg, 'replace');
        setSyncStatus('synced');
      }
    },
    [pushProgressToCloud]
  );

  // --- Fetch latest progress from cloud ---
  const pullProgressFromCloud = useCallback(
    async (userId: string, isInitial: boolean) => {
      if (!isSupabaseConfigured || !supabase) return;
      try {
        const { data: progRow, error } = await supabase
          .from('user_progress')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();

        if (error) {
          console.warn('[ProshnoLab Sync] Pull failed:', error.code, error.message);
          if (isInitial) {
            hydratedUserIdRef.current = userId;
          }
          setSyncStatus('error');
          return;
        }

        if (progRow) {
          applyRemoteRow(userId, progRow as Record<string, unknown>, isInitial);
        } else if (isInitial) {
          // Brand-new account with no remote row yet
          let storedOwner: string | null = null;
          try {
            storedOwner = localStorage.getItem(PROGRESS_OWNER_KEY);
          } catch {
            // ignore
          }
          const seed = storedOwner === userId || !storedOwner ? progressRef.current : normalizeRemoteProgress({});
          if (storedOwner && storedOwner !== userId) {
            suppressNextUploadRef.current = true;
            onHydrateRef.current?.(seed, 'replace');
          }
          try {
            localStorage.setItem(PROGRESS_OWNER_KEY, userId);
          } catch {
            // ignore
          }
          hydratedUserIdRef.current = userId;
          await pushProgressToCloud(userId, seed);
        }
      } catch {
        if (isInitial) hydratedUserIdRef.current = userId;
        setSyncStatus('error');
      }
    },
    [applyRemoteRow, pushProgressToCloud]
  );

  // --- Manual Sync Now (tap on sync icon) ---
  const syncNow = useCallback(async () => {
    const uid = activeUserIdRef.current;
    if (!uid || !isSupabaseConfigured || !supabase) return;
    if (pendingUploadRef.current) {
      if (uploadTimerRef.current) {
        window.clearTimeout(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
      await pushProgressToCloud(uid, progressRef.current);
    }
    await pullProgressFromCloud(uid, false);
  }, [pushProgressToCloud, pullProgressFromCloud]);

  // --- Real Supabase Session Hydration ---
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
        activeUserIdRef.current = null;
        hydratedUserIdRef.current = null;
        lastRemoteUpdatedAtRef.current = null;
        lastUploadedSigRef.current = '';
        if (active) {
          setCurrentUser(null);
          setIsRealtimeLive(false);
          setAuthLoading(false);
        }
        return;
      }

      const alreadyLoadedSameUser = activeUserIdRef.current === authUser.id;
      activeUserIdRef.current = authUser.id;

      // Immediately let the authenticated user into the homepage!
      const fallback = buildFallbackProfile(authUser);
      if (active) {
        setAuthError(null);
        setCurrentUser((prev) => (prev && prev.id === authUser.id ? prev : fallback));
        setAuthLoading(false);
      }

      // Clean OAuth tokens / PKCE ?code= from URL once session is established while preserving the current route!
      try {
        const hasOAuthParams =
          window.location.search.includes('code=') ||
          window.location.search.includes('error=') ||
          window.location.hash.includes('access_token=');
        if (hasOAuthParams) {
          const url = new URL(window.location.href);
          url.searchParams.delete('code');
          url.searchParams.delete('error');
          url.searchParams.delete('error_description');
          const cleanSearch = url.searchParams.toString();
          const cleanUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`;
          window.history.replaceState({}, '', cleanUrl);
        }
      } catch {
        // ignore
      }

      // Avoid double-fetching when onAuthStateChange + getSession both fire on boot
      if (!alreadyLoadedSameUser || hydratedUserIdRef.current !== authUser.id) {
        setSyncStatus('syncing');
        await pullProgressFromCloud(authUser.id, true);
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
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' && activeUserIdRef.current === session?.user?.id) {
        return;
      }
      loadSession(session?.user ?? null);
    });

    supabase.auth.getSession().then(({ data }) => {
      const pendingCode = window.location.search.includes('code=');
      if (data.session?.user || !pendingCode) {
        loadSession(data.session?.user ?? null);
      }
    });

    const fallbackTimer = window.setTimeout(() => {
      if (active) setAuthLoading(false);
    }, 5000);

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      sub.subscription.unsubscribe();
    };
  }, [refreshAdminData, pullProgressFromCloud]);

  // --- REALTIME CROSS-DEVICE SUBSCRIPTION + Focus/Online/Polling Fallback ---
  const currentUserId = currentUser?.id ?? null;
  const isBlocked = currentUser?.status === 'blocked';

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !currentUserId || isBlocked) {
      setIsRealtimeLive(false);
      return;
    }

    let isSubscribed = false;

    const channel = supabase
      .channel(`user-progress-${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_progress',
          filter: `user_id=eq.${currentUserId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            if (payload.new && typeof payload.new === 'object') {
              applyRemoteRow(currentUserId, payload.new as Record<string, unknown>, false);
            }
          }
        }
      )
      .subscribe((status) => {
        isSubscribed = status === 'SUBSCRIBED';
        setIsRealtimeLive(isSubscribed);
      });

    // Mobile/background tab resilience: pull fresh state whenever user returns to app or reconnects
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        pullProgressFromCloud(currentUserId, false);
      } else if (document.visibilityState === 'hidden' && pendingUploadRef.current) {
        if (uploadTimerRef.current) {
          window.clearTimeout(uploadTimerRef.current);
          uploadTimerRef.current = null;
        }
        pushProgressToCloud(currentUserId, progressRef.current);
      }
    };
    const onFocus = () => pullProgressFromCloud(currentUserId, false);
    const onOnline = () => {
      if (pendingUploadRef.current) {
        pushProgressToCloud(currentUserId, progressRef.current).then(() =>
          pullProgressFromCloud(currentUserId, false)
        );
      } else {
        pullProgressFromCloud(currentUserId, false);
      }
    };

    // Fallback poll every 15s while visible IF Realtime WebSocket isn't subscribed yet
    const pollTimer = window.setInterval(() => {
      if (!isSubscribed && document.visibilityState === 'visible') {
        pullProgressFromCloud(currentUserId, false);
      }
    }, 15000);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);

    return () => {
      window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      supabase!.removeChannel(channel);
      setIsRealtimeLive(false);
    };
  }, [currentUserId, isBlocked, applyRemoteRow, pullProgressFromCloud, pushProgressToCloud]);

  // --- Auto-sync local edits to cloud (fast 500ms debounce, zero echo, never before initial pull!) ---
  useEffect(() => {
    if (!currentUserId || isBlocked) return;

    const answeredList = Object.values(progress.answers);
    const attempted = answeredList.length;
    const correct = answeredList.filter((a) => a.isCorrect).length;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

    if (!isSupabaseConfigured || !supabase) {
      setUsers((prev) => {
        const next = prev.map((u) =>
          u.id === currentUserId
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

    // CRITICAL GUARD: never upload before initial cloud hydration completes for this user!
    if (hydratedUserIdRef.current !== currentUserId) return;

    if (suppressNextUploadRef.current) {
      suppressNextUploadRef.current = false;
      return;
    }

    const sig = progressSignature(progress);
    if (sig === lastUploadedSigRef.current) return;

    pendingUploadRef.current = true;
    try {
      localStorage.setItem(PROGRESS_DIRTY_KEY, '1');
    } catch {
      // ignore
    }
    setSyncStatus('syncing');

    if (uploadTimerRef.current) window.clearTimeout(uploadTimerRef.current);
    uploadTimerRef.current = window.setTimeout(() => {
      uploadTimerRef.current = null;
      pushProgressToCloud(currentUserId, progress);
    }, 500);

    return () => {
      if (uploadTimerRef.current) {
        window.clearTimeout(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
    };
  }, [progress, currentUserId, isBlocked, pushProgressToCloud]);

  // --- Auth Actions ---
  const signInWithGoogle = async (): Promise<{ error?: string }> => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      return error ? { error: error.message } : {};
    }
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
    // Flush any unsaved progress before signing out
    const uid = activeUserIdRef.current;
    if (uid && pendingUploadRef.current && isSupabaseConfigured && supabase) {
      if (uploadTimerRef.current) {
        window.clearTimeout(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
      await pushProgressToCloud(uid, progressRef.current);
    }
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    activeUserIdRef.current = null;
    hydratedUserIdRef.current = null;
    lastRemoteUpdatedAtRef.current = null;
    lastUploadedSigRef.current = '';
    localStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem(PROGRESS_OWNER_KEY);
    localStorage.removeItem(PROGRESS_DIRTY_KEY);
    onClearRef.current?.();
    setCurrentUser(null);
    setIsRealtimeLive(false);
    setSyncStatus('idle');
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
    isRealtimeLive,
    syncNow,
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

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { callFn } from "@/lib/api";
import type { UserKind } from "@/lib/types";

type Me = {
  userId: string;
  email: string | null;
  tenantId: string;
  isGlobalAdmin: boolean;
  kind: UserKind;
  fullName: string | null;
  avatarUrl: string | null;
};

export type ProfileSnapshot = {
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  kind: UserKind;
};

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isGlobalAdmin: boolean;
  kind: UserKind;
  profile: ProfileSnapshot | null;
  refreshMe: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const DEACTIVATED_PATTERNS = ["account_deactivated", "profile not found"];
function isDeactivatedError(message: string | null): boolean {
  if (!message) return false;
  const m = message.toLowerCase();
  return DEACTIVATED_PATTERNS.some((p) => m.includes(p));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGlobalAdmin, setIsGlobalAdmin] = useState(false);
  const [kind, setKind] = useState<UserKind>("client");
  const [profile, setProfile] = useState<ProfileSnapshot | null>(null);
  const navigate = useNavigate();
  const handlingDeactivation = useRef(false);

  const handleDeactivated = useCallback(async () => {
    if (handlingDeactivation.current) return;
    handlingDeactivation.current = true;
    const email = session?.user?.email ?? null;
    try { await supabase.auth.signOut(); } catch { /* */ }
    setSession(null);
    setIsGlobalAdmin(false);
    setProfile(null);
    toast.error(t("auth.errors.deactivatedTitle"), { description: t("auth.errors.deactivatedDesc") });
    navigate({ to: "/account-deactivated", search: email ? { email } : {} });
  }, [navigate, session?.user?.email, t]);

  const fetchMe = useCallback(async () => {
    const res = await callFn<Me>("users-me");
    if (res.error) {
      if (isDeactivatedError(res.error)) { await handleDeactivated(); return; }
      setIsGlobalAdmin(false);
      return;
    }
    setIsGlobalAdmin(!!res.data?.isGlobalAdmin);
    setKind(res.data?.kind ?? "client");
  }, [handleDeactivated]);

  const refreshProfile = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user.id;
    if (!uid) { setProfile(null); return; }
    const { data, error } = await supabase
      .from("profiles")
      .select("full_name, email, avatar_url, kind")
      .eq("id", uid)
      .maybeSingle();
    if (error || !data) { setProfile(null); return; }
    const k = ((data as { kind?: string }).kind as UserKind) ?? "client";
    setProfile({
      fullName: data.full_name,
      email: data.email,
      avatarUrl: data.avatar_url,
      kind: k,
    });
    setKind(k);
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setLoading(false);
      if (newSession) {
        handlingDeactivation.current = false;
        setTimeout(() => { fetchMe(); refreshProfile(); }, 0);
      } else {
        setIsGlobalAdmin(false);
        setProfile(null);
        setKind("client");
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
      if (data.session) { fetchMe(); refreshProfile(); }
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsGlobalAdmin(false);
    setProfile(null);
    setKind("client");
  };

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, isGlobalAdmin, kind, profile, refreshMe: fetchMe, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

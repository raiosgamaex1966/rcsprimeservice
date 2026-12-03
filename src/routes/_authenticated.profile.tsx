import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { translateError } from "@/lib/errors";
import { useEffect, useRef, useState, type FormEvent, type ChangeEvent } from "react";
import {
  Loader2,
  User as UserIcon,
  Mail,
  KeyRound,
  Save,
  Camera,
  Trash2,
  AlertTriangle,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { callFn } from "@/lib/api";
import { useAuth } from "@/auth/AuthProvider";
import { evaluatePassword } from "@/lib/password";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordConfirmInput } from "@/components/auth/PasswordConfirmInput";
import { UserAvatar } from "@/components/UserAvatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
});

type ProfileRow = {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
};

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ACCEPTED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

function ProfilePage() {
  const { t, i18n } = useTranslation();
  const { user, loading: authLoading, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [fullName, setFullName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [emailCurrentPwd, setEmailCurrentPwd] = useState("");
  const [emailVisible, setEmailVisible] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);

  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdCurrentVisible, setPwdCurrentVisible] = useState(false);
  const [pwdNew, setPwdNew] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const pwdEval = evaluatePassword(pwdNew);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePwd, setDeletePwd] = useState("");
  const [deletePwdVisible, setDeletePwdVisible] = useState(false);
  const [deleteEmailConfirm, setDeleteEmailConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoadingProfile(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, email, avatar_url, created_at")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        toast.error(t("profile.toasts.loadFailed"));
      } else if (data) {
        setProfile(data as ProfileRow);
        setFullName(data.full_name ?? "");
      }
      setLoadingProfile(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, t]);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length === 0) {
      toast.error(t("profile.toasts.needName"));
      return;
    }
    if (trimmed.length > 120) {
      toast.error(t("profile.toasts.nameTooLong"));
      return;
    }
    setSavingName(true);
    const res = await callFn<{ ok: true }>("profile-update", {
      action: "update_name",
      full_name: trimmed,
    });
    setSavingName(false);
    if (res.error) {
      toast.error(translateError(res.errorPayload ?? res.error));
      return;
    }
    toast.success(t("profile.toasts.nameUpdated"));
    setProfile((p) => (p ? { ...p, full_name: trimmed } : p));
    refreshProfile();
  };

  const handleAvatarPick = () => fileInputRef.current?.click();

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file || !user) return;

    if (!ACCEPTED_AVATAR_TYPES.includes(file.type)) {
      toast.error(t("profile.toasts.invalidFormat"));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error(t("profile.toasts.imageTooLarge"));
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      // Sufixo aleatório de 16 bytes (~128 bits) torna o path imprevisível,
      // impedindo enumeração mesmo com bucket público.
      const rand = crypto.getRandomValues(new Uint8Array(16));
      const token = Array.from(rand, (b) => b.toString(16).padStart(2, "0")).join("");
      const path = `${user.id}/avatar-${Date.now()}-${token}.${ext}`;

      try {
        const { data: existing } = await supabase.storage
          .from("avatars")
          .list(user.id, { limit: 50 });
        if (existing && existing.length > 0) {
          await supabase.storage
            .from("avatars")
            .remove(existing.map((f) => `${user.id}/${f.name}`));
        }
      } catch {
        /* ignore */
      }

      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = `${pub.publicUrl}?v=${Date.now()}`;

      const res = await callFn<{ ok: true }>("profile-update", {
        action: "update_avatar",
        avatar_url: publicUrl,
      });
      if (res.error) {
        toast.error(translateError(res.errorPayload ?? res.error));
        return;
      }
      setProfile((p) => (p ? { ...p, avatar_url: publicUrl } : p));
      refreshProfile();
      toast.success(t("profile.toasts.photoUpdated"));
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : t("profile.toasts.uploadFailed");
      toast.error(message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user || !profile?.avatar_url) return;
    setRemovingAvatar(true);
    try {
      try {
        const { data: existing } = await supabase.storage
          .from("avatars")
          .list(user.id, { limit: 50 });
        if (existing && existing.length > 0) {
          await supabase.storage
            .from("avatars")
            .remove(existing.map((f) => `${user.id}/${f.name}`));
        }
      } catch {
        /* ignore */
      }

      const res = await callFn<{ ok: true }>("profile-update", {
        action: "update_avatar",
        avatar_url: null,
      });
      if (res.error) {
        toast.error(translateError(res.errorPayload ?? res.error));
        return;
      }
      setProfile((p) => (p ? { ...p, avatar_url: null } : p));
      refreshProfile();
      toast.success(t("profile.toasts.photoRemoved"));
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleSaveEmail = async (e: FormEvent) => {
    e.preventDefault();
    const next = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
      toast.error(t("profile.toasts.invalidEmail"));
      return;
    }
    if (emailCurrentPwd.length === 0) {
      toast.error(t("profile.toasts.needCurrentPwdEmail"));
      return;
    }
    setSavingEmail(true);
    const res = await callFn<{ ok: true }>("profile-update", {
      action: "update_email",
      current_password: emailCurrentPwd,
      new_email: next,
    });
    setSavingEmail(false);
    if (res.error) {
      toast.error(translateError(res.errorPayload ?? res.error));
      return;
    }
    toast.success(t("profile.toasts.emailUpdated"));
    setProfile((p) => (p ? { ...p, email: next } : p));
    setNewEmail("");
    setEmailCurrentPwd("");
    refreshProfile();
  };

  const handleSavePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdCurrent.length === 0) {
      toast.error(t("profile.toasts.needCurrentPwd"));
      return;
    }
    if (!pwdEval.allValid) {
      toast.error(t("profile.toasts.newPwdRules"));
      return;
    }
    if (pwdNew !== pwdConfirm) {
      toast.error(t("profile.toasts.confirmMismatch"));
      return;
    }
    if (pwdNew === pwdCurrent) {
      toast.error(t("profile.toasts.samePassword"));
      return;
    }
    setSavingPwd(true);
    const res = await callFn<{ ok: true }>("profile-update", {
      action: "update_password",
      current_password: pwdCurrent,
      new_password: pwdNew,
    });
    setSavingPwd(false);
    if (res.error) {
      toast.error(translateError(res.errorPayload ?? res.error));
      return;
    }
    toast.success(t("profile.toasts.passwordUpdated"));
    setPwdCurrent("");
    setPwdNew("");
    setPwdConfirm("");
  };

  const openDelete = () => {
    setDeletePwd("");
    setDeleteEmailConfirm("");
    setDeleteOpen(true);
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile?.email) {
      toast.error(t("profile.toasts.noEmail"));
      return;
    }
    if (deleteEmailConfirm.trim().toLowerCase() !== profile.email.toLowerCase()) {
      toast.error(t("profile.toasts.emailMismatch"));
      return;
    }
    if (deletePwd.length === 0) {
      toast.error(t("profile.toasts.needCurrentPwd"));
      return;
    }
    setDeleting(true);
    const res = await callFn<{ ok: true }>("profile-update", {
      action: "delete_account",
      current_password: deletePwd,
      confirm_email: deleteEmailConfirm.trim().toLowerCase(),
    });
    setDeleting(false);
    if (res.error) {
      toast.error(translateError(res.errorPayload ?? res.error));
      return;
    }
    toast.success(t("profile.toasts.accountDeleted"));
    setDeleteOpen(false);
    try {
      await signOut();
    } catch {
      /* ignore */
    }
    navigate({ to: "/login" });
  };

  if (authLoading || loadingProfile) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
        <Skeleton className="mb-4 h-8 w-48" />
        <Skeleton className="mb-6 h-4 w-72" />
        <Card className="p-6">
          <Skeleton className="h-32 w-full" />
        </Card>
      </div>
    );
  }

  const deleteEmailMatches =
    deleteEmailConfirm.trim().toLowerCase() === (profile?.email ?? "").toLowerCase();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("profile.title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("profile.subtitle")}</p>
      </div>

      <Card className="mb-6 border-border/60 p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="relative">
            <UserAvatar
              name={profile?.full_name}
              email={profile?.email}
              url={profile?.avatar_url}
              className="h-20 w-20 text-2xl"
            />
            {uploadingAvatar && (
              <div className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-foreground">
              {profile?.full_name || t("profile.noName")}
            </p>
            <p className="truncate text-sm text-muted-foreground">{profile?.email}</p>
            {profile?.created_at && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("profile.createdOn", {
                  date: new Date(profile.created_at).toLocaleDateString(i18n.language),
                })}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_AVATAR_TYPES.join(",")}
                className="sr-only"
                onChange={handleAvatarChange}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleAvatarPick}
                disabled={uploadingAvatar || removingAvatar}
              >
                <Camera className="mr-2 h-3.5 w-3.5" />
                {profile?.avatar_url ? t("profile.changePhoto") : t("profile.addPhoto")}
              </Button>
              {profile?.avatar_url && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleRemoveAvatar}
                  disabled={uploadingAvatar || removingAvatar}
                  className="text-muted-foreground hover:text-destructive"
                >
                  {removingAvatar ? (
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="mr-2 h-3.5 w-3.5" />
                  )}
                  {t("common.remove")}
                </Button>
              )}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">{t("profile.photoHint")}</p>
          </div>
        </div>
      </Card>

      <Card className="mb-6 border-border/60 p-6 shadow-[var(--shadow-sm)]">
        <div className="mb-4 flex items-center gap-2">
          <UserIcon className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">{t("profile.personalInfo")}</h2>
        </div>
        <form onSubmit={handleSaveName} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="full_name">{t("auth.fullName")}</Label>
            <Input
              id="full_name"
              value={fullName}
              maxLength={120}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t("auth.fullNamePlaceholder")}
              disabled={savingName}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={savingName}>
              {savingName ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-2 h-3.5 w-3.5" />}
              {t("profile.saveName")}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="mb-6 border-border/60 p-6 shadow-[var(--shadow-sm)]">
        <div className="mb-4 flex items-center gap-2">
          <Mail className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">{t("profile.emailSection")}</h2>
        </div>
        <form onSubmit={handleSaveEmail} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label>{t("profile.currentEmail")}</Label>
            <Input value={profile?.email ?? ""} disabled readOnly />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new_email">{t("profile.newEmail")}</Label>
            <Input
              id="new_email"
              type="email"
              autoComplete="email"
              value={newEmail}
              maxLength={254}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder={t("profile.newEmailPlaceholder")}
              disabled={savingEmail}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email_current_pwd">{t("profile.currentPassword")}</Label>
            <div className="relative">
              <Input
                id="email_current_pwd"
                type={emailVisible ? "text" : "password"}
                autoComplete="current-password"
                value={emailCurrentPwd}
                onChange={(e) => setEmailCurrentPwd(e.target.value)}
                disabled={savingEmail}
                className="pr-16"
              />
              <button
                type="button"
                onClick={() => setEmailVisible((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-xs text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {emailVisible ? t("password.hide") : t("password.show")}
              </button>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={savingEmail || newEmail.trim().length === 0 || emailCurrentPwd.length === 0}
            >
              {savingEmail ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-2 h-3.5 w-3.5" />}
              {t("profile.saveEmail")}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="mb-6 border-border/60 p-6 shadow-[var(--shadow-sm)]">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">{t("profile.passwordSection")}</h2>
        </div>
        <form onSubmit={handleSavePassword} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="pwd_current">{t("profile.currentPassword")}</Label>
            <div className="relative">
              <Input
                id="pwd_current"
                type={pwdCurrentVisible ? "text" : "password"}
                autoComplete="current-password"
                value={pwdCurrent}
                onChange={(e) => setPwdCurrent(e.target.value)}
                disabled={savingPwd}
                className="pr-16"
              />
              <button
                type="button"
                onClick={() => setPwdCurrentVisible((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-xs text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {pwdCurrentVisible ? t("password.hide") : t("password.show")}
              </button>
            </div>
          </div>

          <PasswordInput
            id="pwd_new"
            label={t("auth.newPassword")}
            value={pwdNew}
            onChange={setPwdNew}
            disabled={savingPwd}
          />

          <PasswordConfirmInput
            id="pwd_confirm"
            value={pwdConfirm}
            onChange={setPwdConfirm}
            compareTo={pwdNew}
            disabled={savingPwd}
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={savingPwd || pwdCurrent.length === 0 || !pwdEval.allValid || pwdNew !== pwdConfirm}
            >
              {savingPwd ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <KeyRound className="mr-2 h-3.5 w-3.5" />}
              {t("profile.savePassword")}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="mb-6 border-destructive/40 bg-destructive/5 p-6 shadow-[var(--shadow-sm)]">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-destructive" />
          <h2 className="text-base font-semibold text-destructive">{t("profile.dangerZone")}</h2>
        </div>
        <p className="text-sm text-muted-foreground">{t("profile.deleteAccountDesc")}</p>
        <div className="mt-4">
          <Button type="button" variant="destructive" size="sm" onClick={openDelete}>
            <Trash2 className="mr-2 h-3.5 w-3.5" />
            {t("profile.deleteAccount")}
          </Button>
        </div>
      </Card>

      <Dialog open={deleteOpen} onOpenChange={(o) => !deleting && setDeleteOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              {t("profile.deleteAccountTitle")}
            </DialogTitle>
            <DialogDescription>{t("profile.deleteAccountDesc")}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDeleteAccount} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="del_email">
                {t("profile.deleteConfirmEmail")}:{" "}
                <span className="font-mono text-xs text-foreground">{profile?.email}</span>
              </Label>
              <Input
                id="del_email"
                type="email"
                autoComplete="off"
                value={deleteEmailConfirm}
                onChange={(e) => setDeleteEmailConfirm(e.target.value)}
                placeholder={profile?.email ?? ""}
                disabled={deleting}
                aria-invalid={deleteEmailConfirm.length > 0 && !deleteEmailMatches ? true : undefined}
                className={
                  deleteEmailConfirm.length > 0 && !deleteEmailMatches
                    ? "border-destructive focus-visible:ring-destructive"
                    : undefined
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="del_pwd">{t("profile.currentPassword")}</Label>
              <div className="relative">
                <Input
                  id="del_pwd"
                  type={deletePwdVisible ? "text" : "password"}
                  autoComplete="current-password"
                  value={deletePwd}
                  onChange={(e) => setDeletePwd(e.target.value)}
                  disabled={deleting}
                  className="pr-16"
                />
                <button
                  type="button"
                  onClick={() => setDeletePwdVisible((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-xs text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {deletePwdVisible ? t("password.hide") : t("password.show")}
                </button>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={deleting || !deleteEmailMatches || deletePwd.length === 0}
              >
                {deleting ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-2 h-3.5 w-3.5" />}
                {t("profile.deleteConfirmButton")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

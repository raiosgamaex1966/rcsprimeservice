import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Loader2, Upload, Trash2 } from "lucide-react";
import { MapEmbed, extractMapSrc } from "@/components/MapEmbed";
import { toast } from "sonner";
import { callFn } from "@/lib/api";
import type { Category, Professional } from "@/lib/types";
import { useAuth } from "@/auth/AuthProvider";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ACCEPTED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") return reject(new Error("read_failed"));
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error ?? new Error("read_failed"));
    reader.readAsDataURL(file);
  });
}

export const Route = createFileRoute("/_authenticated/meu-perfil-profissional")({
  component: ProPerfilPage,
});

function ProPerfilPage() {
  const { refreshMe, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    display_name: "",
    headline: "",
    bio: "",
    category_id: "",
    city: "",
    state: "",
    whatsapp: "",
    avatar_url: "",
    years_experience: "",
    accepting_clients: true,
    is_online: false,
    map_embed_url: "",
  });

  const handlePickAvatar = () => fileInputRef.current?.click();

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ACCEPTED_AVATAR_TYPES.includes(file.type)) {
      toast.error("Formato inválido. Use JPG, PNG ou WEBP.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Arquivo muito grande (máx. 2MB).");
      return;
    }

    setUploadingAvatar(true);
    try {
      const b64 = await fileToBase64(file);
      const res = await callFn<{ avatar_url: string }>("professional-avatar-upload", {
        action: "upload",
        file_base64: b64,
        mime_type: file.type,
      });
      if (res.error || !res.data?.avatar_url) {
        toast.error(res.error ?? "Falha ao enviar foto");
        return;
      }
      setForm((f) => ({ ...f, avatar_url: res.data!.avatar_url }));
      toast.success("Foto enviada!");
      await refreshProfile();
    } catch {
      toast.error("Falha ao processar arquivo");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!form.avatar_url) return;
    setRemovingAvatar(true);
    try {
      const res = await callFn<{ avatar_url: null }>("professional-avatar-upload", {
        action: "remove",
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setForm((f) => ({ ...f, avatar_url: "" }));
      toast.success("Foto removida");
      await refreshProfile();
    } finally {
      setRemovingAvatar(false);
    }
  };

  useEffect(() => {
    Promise.all([
      callFn<{ rows: Category[] }>("categories-list"),
      callFn<Professional>("professionals-me"),
    ]).then(([c, p]) => {
      setCategories(c.data?.rows ?? []);
      if (p.data) {
        setForm({
          display_name: p.data.display_name ?? "",
          headline: p.data.headline ?? "",
          bio: p.data.bio ?? "",
          category_id: p.data.category_id ?? "",
          city: p.data.city ?? "",
          state: p.data.state ?? "",
          whatsapp: p.data.whatsapp ?? "",
          avatar_url: p.data.avatar_url ?? "",
          years_experience: p.data.years_experience != null ? String(p.data.years_experience) : "",
          accepting_clients: p.data.accepting_clients,
          is_online: p.data.is_online,
          map_embed_url: p.data.map_embed_url ?? "",
        });
      }
      setLoading(false);
    });
  }, []);

  const submit = async () => {
    if (!form.display_name.trim()) {
      toast.error("Nome é obrigatório");
      return;
    }
    setSaving(true);
    const res = await callFn<Professional>("professionals-upsert", {
      ...form,
      years_experience: form.years_experience ? Number(form.years_experience) : null,
      category_id: form.category_id || null,
    });
    setSaving(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Perfil profissional salvo!");
    await Promise.all([refreshMe(), refreshProfile()]);
    if (res.data?.id) navigate({ to: "/profissional/$id", params: { id: res.data.id } });
  };

  if (loading)
    return (
      <div className="p-8">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Meu perfil profissional</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Estes dados aparecem para clientes que buscam profissionais.
      </p>

      <Card className="mt-6 space-y-4 p-6">
        <div>
          <Label>Nome de exibição *</Label>
          <Input
            value={form.display_name}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
          />
        </div>
        <div>
          <Label>Título curto (1 linha)</Label>
          <Input
            value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            placeholder="Ex: Eletricista residencial 24h"
          />
        </div>
        <div>
          <Label>Sobre você</Label>
          <Textarea
            rows={4}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Categoria</Label>
            <Select
              value={form.category_id || "none"}
              onValueChange={(v) => setForm({ ...form, category_id: v === "none" ? "" : v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem categoria</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Anos de experiência</Label>
            <Input
              type="number"
              min="0"
              value={form.years_experience}
              onChange={(e) => setForm({ ...form, years_experience: e.target.value })}
            />
          </div>
          <div>
            <Label>Cidade</Label>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div>
            <Label>Estado (UF)</Label>
            <Input
              maxLength={2}
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })}
            />
          </div>
          <div>
            <Label>WhatsApp</Label>
            <Input
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="(11) 99999-9999"
            />
          </div>
        </div>

        <div className="rounded-lg border border-border p-4">
          <Label>Foto do perfil</Label>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar className="h-20 w-20">
              {form.avatar_url ? (
                <AvatarImage
                  src={form.avatar_url}
                  alt={form.display_name || "Avatar"}
                  className="object-cover"
                />
              ) : null}
              <AvatarFallback>
                {(form.display_name || "?").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_AVATAR_TYPES.join(",")}
                  className="hidden"
                  onChange={handleAvatarChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePickAvatar}
                  disabled={uploadingAvatar || removingAvatar}
                >
                  {uploadingAvatar ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-4 w-4" />
                  )}
                  {form.avatar_url ? "Trocar foto" : "Enviar foto"}
                </Button>
                {form.avatar_url && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveAvatar}
                    disabled={uploadingAvatar || removingAvatar}
                  >
                    {removingAvatar ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="mr-2 h-4 w-4" />
                    )}
                    Remover
                  </Button>
                )}
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Ou informe uma URL pública</Label>
                <Input
                  value={form.avatar_url}
                  onChange={(e) => setForm({ ...form, avatar_url: e.target.value })}
                  placeholder="https://..."
                  className="mt-1"
                />
              </div>
              <p className="text-xs text-muted-foreground">JPG, PNG ou WEBP — até 2MB.</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border border-border p-4">
          <Label>Localização no mapa (Google Maps)</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            No Google Maps abra o local desejado, clique em{" "}
            <strong>Compartilhar → Incorporar um mapa</strong> e cole aqui o código{" "}
            <code>&lt;iframe&gt;</code> inteiro ou apenas o link <code>src</code>.
          </p>
          <Textarea
            rows={3}
            className="mt-2 font-mono text-xs"
            value={form.map_embed_url}
            onChange={(e) => setForm({ ...form, map_embed_url: e.target.value })}
            placeholder='<iframe src="https://www.google.com/maps/embed?pb=..." ...></iframe>'
          />
          {form.map_embed_url.trim() &&
            (extractMapSrc(form.map_embed_url) ? (
              <div className="mt-3 overflow-hidden rounded-md border border-border">
                <MapEmbed value={form.map_embed_url} />
              </div>
            ) : (
              <p className="mt-2 text-xs text-destructive">
                URL inválida. Cole o código de incorporação do Google Maps (iframe ou link{" "}
                <code>src</code>).
              </p>
            ))}
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <p className="font-medium">Aceitando clientes</p>
            <p className="text-xs text-muted-foreground">Aparece nos resultados de busca</p>
          </div>
          <Switch
            checked={form.accepting_clients}
            onCheckedChange={(v) => setForm({ ...form, accepting_clients: v })}
          />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <p className="font-medium">Online agora</p>
            <p className="text-xs text-muted-foreground">Mostra um indicador verde no perfil</p>
          </div>
          <Switch
            checked={form.is_online}
            onCheckedChange={(v) => setForm({ ...form, is_online: v })}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button onClick={submit} disabled={saving}>
            {saving ? "Salvando…" : "Salvar perfil"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

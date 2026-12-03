// Cache SWR leve para chamadas read-only do site público (home, busca).
// - Memória + sessionStorage (sobrevive a reload, descartado ao fechar a aba).
// - Stale-while-revalidate: devolve valor stale imediatamente e revalida em
//   background, evitando placeholder vazio em revisitas.
// - Deduplica chamadas concorrentes pela mesma chave.

import { callFn, type FnResponse } from "@/lib/api";

type Entry<T> = { data: T; expiresAt: number };

const memCache = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

function storageKey(key: string) {
  return `swr:${key}`;
}

function readStorage<T>(key: string): Entry<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Entry<T>;
    if (!parsed || typeof parsed.expiresAt !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStorage<T>(key: string, entry: Entry<T>) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(storageKey(key), JSON.stringify(entry));
  } catch {
    /* quota / private mode — ignore */
  }
}

export type SWRResult<T> = {
  /** Valor disponível imediatamente (cache fresco ou stale). Pode ser null no primeiro fetch. */
  cached: T | null;
  /** Promise resolvida com o valor "fresh" depois da revalidação. */
  fresh: Promise<T | null>;
};

export type SWROptions = {
  /** Tempo em que o valor é considerado fresco (sem revalidação). Default 60s. */
  ttlMs?: number;
};

/**
 * Faz fetch com SWR para `callFn`. Devolve dado em cache (se existir) e
 * uma promise com o valor revalidado.
 */
export function fetchSWR<T>(
  key: string,
  fnName: string,
  body?: Record<string, unknown>,
  options: SWROptions = {},
): SWRResult<T> {
  const ttlMs = options.ttlMs ?? 60_000;
  const now = Date.now();

  // 1. Resolve valor disponível agora (memória → storage).
  let cached: Entry<T> | null = (memCache.get(key) as Entry<T> | undefined) ?? null;
  if (!cached) {
    const fromStorage = readStorage<T>(key);
    if (fromStorage) {
      cached = fromStorage;
      memCache.set(key, fromStorage);
    }
  }

  const isFresh = cached !== null && cached.expiresAt > now;

  // 2. Se está fresco, não revalida — devolve direto.
  if (isFresh && cached) {
    return { cached: cached.data, fresh: Promise.resolve(cached.data) };
  }

  // 3. Caso contrário dispara fetch (deduplicado).
  let pending = inflight.get(key) as Promise<T | null> | undefined;
  if (!pending) {
    pending = (async () => {
      const res: FnResponse<T> = await callFn<T>(fnName, body);
      if (res.data) {
        const entry: Entry<T> = { data: res.data, expiresAt: Date.now() + ttlMs };
        memCache.set(key, entry);
        writeStorage(key, entry);
        return res.data;
      }
      // Em erro mantém o cache stale se houver.
      return cached?.data ?? null;
    })().finally(() => {
      inflight.delete(key);
    });
    inflight.set(key, pending);
  }

  return { cached: cached?.data ?? null, fresh: pending };
}

/** Limpa uma chave (útil após mutations que invalidam). */
export function invalidateSWR(key: string) {
  memCache.delete(key);
  if (typeof window !== "undefined") {
    try { window.sessionStorage.removeItem(storageKey(key)); } catch { /* ignore */ }
  }
}

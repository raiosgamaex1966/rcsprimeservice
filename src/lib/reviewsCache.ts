// Cache SWR para a paginação de avaliações de profissionais.
// - Persistência em sessionStorage por (professional_id, page, pageSize)
// - TTL configurável; dados expirados são exibidos enquanto revalidam (SWR)
// - Deduplicação de requisições in-flight
// - Cancelamento via AbortSignal externo
// - Prefetch da próxima página em background
// - Invalidação seletiva (por profissional) após mutação
import { callFn } from "@/lib/api";
import type { ProfessionalReview } from "@/lib/types";

export type ReviewsPage = { rows: ProfessionalReview[]; total: number };
type CacheEntry = { data: ReviewsPage; expiresAt: number };

const TTL_MS = 60_000;
const STORAGE_PREFIX = "reviewsCache:v1:";
const memCache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<ReviewsPage>>();

function key(professionalId: string, page: number, pageSize: number) {
  return `${professionalId}:${page}:${pageSize}`;
}

function storageKey(k: string) {
  return STORAGE_PREFIX + k;
}

function readStorage(k: string): CacheEntry | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey(k));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (!parsed || typeof parsed.expiresAt !== "number" || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStorage(k: string, entry: CacheEntry) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(storageKey(k), JSON.stringify(entry));
  } catch {
    /* quota / disabled — ignore */
  }
}

function removeStorageByPrefix(prefix: string) {
  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(prefix)) toRemove.push(k);
    }
    for (const k of toRemove) window.sessionStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

function getEntry(k: string): CacheEntry | null {
  const mem = memCache.get(k);
  if (mem) return mem;
  const stored = readStorage(k);
  if (stored) {
    memCache.set(k, stored);
    return stored;
  }
  return null;
}

export type CachedReviews = {
  data: ReviewsPage;
  isStale: boolean;
};

/** Snapshot síncrono do cache (mem + storage). */
export function peekReviews(
  professionalId: string,
  page: number,
  pageSize: number,
): CachedReviews | null {
  const entry = getEntry(key(professionalId, page, pageSize));
  if (!entry) return null;
  return { data: entry.data, isStale: entry.expiresAt < Date.now() };
}

async function doFetch(
  professionalId: string,
  page: number,
  pageSize: number,
): Promise<ReviewsPage> {
  const k = key(professionalId, page, pageSize);
  const existing = inflight.get(k);
  if (existing) return existing;
  const promise = callFn<ReviewsPage>("reviews-list", {
    professional_id: professionalId,
    page,
    pageSize,
  })
    .then((r) => {
      if (r.error) throw new Error(r.error);
      const data: ReviewsPage = {
        rows: r.data?.rows ?? [],
        total: r.data?.total ?? 0,
      };
      const entry: CacheEntry = { data, expiresAt: Date.now() + TTL_MS };
      memCache.set(k, entry);
      writeStorage(k, entry);
      return data;
    })
    .finally(() => {
      inflight.delete(k);
    });
  inflight.set(k, promise);
  return promise;
}

export type FetchOptions = {
  signal?: AbortSignal;
  /** Force network even if a fresh cache entry exists. */
  forceRefresh?: boolean;
};

/**
 * SWR fetcher.
 * Calls onCached imediatamente se houver dado em cache (mesmo stale).
 * Sempre retorna o dado fresco (rede) — exceto se já houver fresco em cache.
 */
export async function fetchReviewsSWR(
  professionalId: string,
  page: number,
  pageSize: number,
  opts: FetchOptions & { onCached?: (cached: CachedReviews) => void } = {},
): Promise<ReviewsPage> {
  const { signal, forceRefresh, onCached } = opts;
  const cached = peekReviews(professionalId, page, pageSize);
  if (cached && onCached) onCached(cached);
  if (cached && !cached.isStale && !forceRefresh) return cached.data;

  const promise = doFetch(professionalId, page, pageSize);
  if (!signal) return promise;

  return new Promise<ReviewsPage>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => {
        signal.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener("abort", onAbort);
        reject(e);
      },
    );
  });
}

/** Prefetch silencioso: nunca rejeita, ignora se já houver cache fresco. */
export function prefetchReviews(
  professionalId: string,
  page: number,
  pageSize: number,
): void {
  if (page < 1) return;
  const cached = peekReviews(professionalId, page, pageSize);
  if (cached && !cached.isStale) return;
  void doFetch(professionalId, page, pageSize).catch(() => {
    /* ignore prefetch errors */
  });
}

/** Invalida todas as páginas de um profissional (mem + storage). */
export function invalidateReviews(professionalId: string): void {
  const memKeys: string[] = [];
  for (const k of memCache.keys()) {
    if (k.startsWith(`${professionalId}:`)) memKeys.push(k);
  }
  for (const k of memKeys) memCache.delete(k);
  removeStorageByPrefix(`${STORAGE_PREFIX}${professionalId}:`);
}

/** Invalida tudo (testes / logout). */
export function clearReviewsCache(): void {
  memCache.clear();
  removeStorageByPrefix(STORAGE_PREFIX);
}

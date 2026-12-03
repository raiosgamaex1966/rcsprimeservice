// Centralized toast helpers built on top of `sonner`. The goal is to give the
// whole app a single, consistent vocabulary for user feedback in PT-BR so that
// individual call sites don't reinvent loading/success/error wording.
//
// Two main APIs:
//  1) `apiToast.promise(fn, opts)` — wraps any async work with a loading toast
//     that resolves to success or error. Ideal for fire-and-forget mutations
//     where we don't need to branch on the result.
//  2) `apiToast.run(fn, opts)` — same UX, but resolves to a discriminated
//     result (`{ ok, data }` | `{ ok: false, error }`) so callers can react
//     (close a modal, navigate, refresh state, etc.) without throwing.
//
// Both helpers understand our `FnResponse<T>` shape from `@/lib/api` (where a
// non-null `error` field means a "logical" failure even though the HTTP call
// succeeded) and surface that error string in the toast.

import { toast, type ExternalToast } from "sonner";
import type { FnResponse } from "@/lib/api";

/** Default PT-BR copy used when callers don't override messages. */
export const DEFAULT_TOAST_MESSAGES = {
  loading: "Processando…",
  success: "Operação concluída com sucesso.",
  error: "Não foi possível concluir a operação. Tente novamente.",
} as const;

export type ApiToastMessages<T> = {
  loading?: string;
  /** Static string OR a function that receives the resolved data. */
  success?: string | ((data: T) => string);
  /** Static string OR a function that receives the error message. */
  error?: string | ((error: string) => string);
};

export type ApiToastOptions<T> = ApiToastMessages<T> & {
  /** Forwarded to sonner (id, description, duration, action, etc.). */
  toast?: ExternalToast;
  /**
   * When the resolved value looks like `FnResponse<T>` (i.e. has `data` and
   * `error` keys), `apiToast` automatically treats a non-null `error` as a
   * failure. Set this to `false` to opt out and treat any non-throw as success.
   */
  treatFnResponseErrorAsFailure?: boolean;
};

type AnyFnResponse = { data: unknown; error: unknown };

function looksLikeFnResponse(value: unknown): value is AnyFnResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in (value as Record<string, unknown>) &&
    "error" in (value as Record<string, unknown>)
  );
}

function resolveSuccess<T>(
  value: T,
  msg: ApiToastMessages<T>["success"],
): string {
  if (typeof msg === "function") return (msg as (d: T) => string)(value);
  return msg ?? DEFAULT_TOAST_MESSAGES.success;
}

function resolveError<T>(
  err: unknown,
  msg: ApiToastMessages<T>["error"],
): string {
  const errorMessage =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : DEFAULT_TOAST_MESSAGES.error;
  if (typeof msg === "function") return (msg as (e: string) => string)(errorMessage);
  return msg ?? (errorMessage || DEFAULT_TOAST_MESSAGES.error);
}

/**
 * Wraps an async operation with sonner's loading → success/error toast cycle.
 *
 * Returns the resolved value of `fn` so callers can `await` and continue. If
 * `fn` throws OR returns an `FnResponse` with a non-null `error`, the toast
 * shows the error and the promise REJECTS with that error message — making
 * this helper a drop-in replacement for `await fn()` + manual try/catch +
 * manual toast calls.
 *
 * @example
 *   await apiToast.promise(() => callFn("items-create", payload), {
 *     loading: "Criando item…",
 *     success: "Item criado com sucesso.",
 *     error: (e) => `Falha ao criar item: ${e}`,
 *   });
 */
function apiToastPromise<T>(
  fn: () => Promise<T>,
  opts: ApiToastOptions<T> = {},
): Promise<T> {
  const {
    loading = DEFAULT_TOAST_MESSAGES.loading,
    success,
    error,
    toast: toastOpts,
    treatFnResponseErrorAsFailure = true,
  } = opts;

  // Underlying work, normalized so that `FnResponse` errors become rejections
  // (so sonner's `promise` API can show the error toast for both shapes).
  const work = (async () => {
    const result = await fn();
    if (
      treatFnResponseErrorAsFailure &&
      looksLikeFnResponse(result) &&
      result.error
    ) {
      throw new Error(String(result.error));
    }
    return result;
  })();

  toast.promise(work, {
    loading,
    success: (value) => resolveSuccess(value as T, success),
    error: (err) => resolveError<T>(err, error),
    ...toastOpts,
  });

  return work;
}

/** Discriminated result returned by `apiToast.run`. */
export type ApiRunResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Same UX as `apiToast.promise`, but never throws — instead returns a tagged
 * result. Use this when the call site needs to branch on success/failure
 * (e.g. close a dialog only on success) without try/catch boilerplate.
 *
 * For `FnResponse<T>` returns, the unwrapped `data` is exposed in `result.data`
 * so callers don't have to peel the envelope themselves.
 *
 * @example
 *   const res = await apiToast.run(() => callFn<Item>("items-update", body), {
 *     loading: "Salvando alterações…",
 *     success: "Alterações salvas.",
 *   });
 *   if (res.ok) closeDialog(res.data);
 */
async function apiToastRun<T>(
  fn: () => Promise<T>,
  opts: ApiToastOptions<T> = {},
): Promise<
  T extends FnResponse<infer U> ? ApiRunResult<U> : ApiRunResult<T>
> {
  type Out = T extends FnResponse<infer U> ? ApiRunResult<U> : ApiRunResult<T>;
  try {
    const value = await apiToastPromise(fn, opts);
    if (looksLikeFnResponse(value)) {
      return { ok: true, data: value.data as unknown } as Out;
    }
    return { ok: true, data: value as unknown } as Out;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : DEFAULT_TOAST_MESSAGES.error;
    return { ok: false, error: message } as Out;
  }
}

/** Quick one-shot helpers so callers don't need to import `toast` from sonner
 *  alongside this module. They forward to sonner with no extra logic. */
export const apiToast = {
  promise: apiToastPromise,
  run: apiToastRun,
  success: (message: string, opts?: ExternalToast) => toast.success(message, opts),
  error: (message: string, opts?: ExternalToast) => toast.error(message, opts),
  info: (message: string, opts?: ExternalToast) => toast(message, opts),
  loading: (message: string, opts?: ExternalToast) => toast.loading(message, opts),
  dismiss: (id?: string | number) => toast.dismiss(id),
};

export default apiToast;

export const connected = process.env.NEXT_PUBLIC_CONNECTED === "1";
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    redirect: "error",
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
  });
  if (res.status === 204) return undefined as T;
  const result = await res.json().catch(() => null);
  if (!res.ok || !result) {
    const id = res.headers.get("X-Request-Id");
    const trace = res.status >= 500 && id ? " کد پیگیری " + id : "";
    throw new Error((result?.error?.message || "ارتباط با سرور برقرار نشد.") + trace);
  }
  return result;
}
export function problem(error: unknown) {
  return error instanceof Error && /[آ-ی]/.test(error.message)
    ? error.message
    : "ارتباط با سرور برقرار نشد. دوباره تلاش کن.";
}

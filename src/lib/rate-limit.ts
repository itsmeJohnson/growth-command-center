// Lightweight in-memory sliding-window rate limiter (spec §34).
// Sufficient for a single instance; swap for Redis/Upstash when horizontally scaled.

interface Bucket {
  hits: number[];
}

const store = new Map<string, Bucket>();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * @param key     stable identifier (e.g. `login:email@x.com` or `ip:1.2.3.4`)
 * @param limit   max attempts within the window
 * @param windowMs window length in milliseconds
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = store.get(key) ?? { hits: [] };
  // Drop timestamps outside the window.
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0];
    store.set(key, bucket);
    return { ok: false, remaining: 0, retryAfterSeconds: Math.ceil((windowMs - (now - oldest)) / 1000) };
  }

  bucket.hits.push(now);
  store.set(key, bucket);

  // Opportunistic cleanup to bound memory.
  if (store.size > 5000) {
    for (const [k, b] of store) {
      if (b.hits.every((t) => now - t >= windowMs)) store.delete(k);
    }
  }

  return { ok: true, remaining: limit - bucket.hits.length, retryAfterSeconds: 0 };
}

/** Clear a key's attempts (e.g. after a successful login). */
export function resetRateLimit(key: string) {
  store.delete(key);
}

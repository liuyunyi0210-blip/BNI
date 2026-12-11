import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

/**
 * 速率限制：身分用伺服器簽章 HttpOnly cookie（不採信可偽造 IP）。
 * 計數存 Postgres／PGlite，跨實例共享；DB 不可用時回退本機 Map。
 */

type Bucket = {
  count: number;
  windowStart: number;
  fails: number;
  lockedUntil: number;
  touchedAt: number;
};

const memoryBuckets = new Map<string, Bucket>();
const MAX_BUCKETS = 4000;
const BUCKET_TTL_MS = 2 * 60 * 60 * 1000;

export const RATE_COOKIE = "bni_rl";

function sweepMemory(now: number) {
  if (memoryBuckets.size < MAX_BUCKETS / 2) return;
  for (const [key, b] of memoryBuckets) {
    const idle = now - b.touchedAt > BUCKET_TTL_MS;
    const unlocked = b.lockedUntil < now;
    const windowDone = now - b.windowStart > BUCKET_TTL_MS;
    if (idle && unlocked && windowDone) memoryBuckets.delete(key);
  }
  if (memoryBuckets.size <= MAX_BUCKETS) return;
  const oldest = [...memoryBuckets.entries()].sort((a, b) => a[1].touchedAt - b[1].touchedAt);
  for (let i = 0; i < oldest.length && memoryBuckets.size > MAX_BUCKETS * 0.8; i += 1) {
    memoryBuckets.delete(oldest[i][0]);
  }
}

function memoryBucket(key: string): Bucket {
  const now = Date.now();
  sweepMemory(now);
  let b = memoryBuckets.get(key);
  if (!b) {
    b = { count: 0, windowStart: now, fails: 0, lockedUntil: 0, touchedAt: now };
    memoryBuckets.set(key, b);
  } else {
    b.touchedAt = now;
  }
  return b;
}

/** 限速簽章金鑰：每個程序隨機產生；重啟後舊 cookie 失效並重新簽發。 */
const RATE_KEY = randomBytes(32);

function sign(payload: string): string {
  return createHmac("sha256", RATE_KEY).update(payload).digest("base64url");
}

function readCookie(request: Request, name: string): string | null {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("=") || "");
  }
  return null;
}

export function verifyRateCookie(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [ver, id, sig] = parts;
  if (ver !== "v1" || !/^[a-zA-Z0-9_-]{16,64}$/.test(id)) return null;
  const expected = sign(`v1.${id}`);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    return id;
  } catch {
    return null;
  }
}

export function mintRateCookie(): string {
  const id = randomBytes(18).toString("base64url");
  return `v1.${id}.${sign(`v1.${id}`)}`;
}

export function rateCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" || Boolean(process.env.CURSOR_APP_ID);
  const parts = [
    `${RATE_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${60 * 60 * 24 * 30}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export type RateIdentity = {
  id: string;
  setCookie?: string;
};

export function rateIdentity(request: Request): RateIdentity {
  const existing = verifyRateCookie(readCookie(request, RATE_COOKIE));
  if (existing) return { id: existing };
  const token = mintRateCookie();
  return { id: verifyRateCookie(token)!, setCookie: token };
}

export function appendRateCookie(headers: Headers, identity: RateIdentity) {
  if (identity.setCookie) headers.append("set-cookie", rateCookieHeader(identity.setCookie));
}

export function clientLimitKey(identityId: string, scope: string): string {
  return `${scope}:${identityId}`;
}

export function globalLimitKey(scope: string): string {
  return `${scope}:__global__`;
}

async function loadBucket(key: string): Promise<Bucket> {
  const now = Date.now();
  try {
    const rows = await sql<{
      hit_count: number;
      window_start_ms: string | number;
      fail_count: number;
      locked_until_ms: string | number;
      touched_at_ms: string | number;
    }>(
      `select hit_count, window_start_ms, fail_count, locked_until_ms, touched_at_ms
       from rate_buckets where bucket_key = $1 limit 1`,
      [key],
    );
    const row = rows[0];
    if (!row) {
      return { count: 0, windowStart: now, fails: 0, lockedUntil: 0, touchedAt: now };
    }
    return {
      count: Number(row.hit_count) || 0,
      windowStart: Number(row.window_start_ms) || now,
      fails: Number(row.fail_count) || 0,
      lockedUntil: Number(row.locked_until_ms) || 0,
      touchedAt: Number(row.touched_at_ms) || now,
    };
  } catch {
    return memoryBucket(key);
  }
}

async function saveBucket(key: string, b: Bucket): Promise<void> {
  try {
    await sql(
      `insert into rate_buckets
        (bucket_key, hit_count, window_start_ms, fail_count, locked_until_ms, touched_at_ms)
       values ($1,$2,$3,$4,$5,$6)
       on conflict (bucket_key) do update set
         hit_count = excluded.hit_count,
         window_start_ms = excluded.window_start_ms,
         fail_count = excluded.fail_count,
         locked_until_ms = excluded.locked_until_ms,
         touched_at_ms = excluded.touched_at_ms`,
      [key, b.count, b.windowStart, b.fails, b.lockedUntil, b.touchedAt],
    );
  } catch {
    memoryBuckets.set(key, b);
  }
}

export async function rateLimitExceeded(
  key: string,
  opts: { windowMs: number; max: number },
): Promise<boolean> {
  const now = Date.now();
  const b = await loadBucket(key);
  if (now - b.windowStart > opts.windowMs) {
    b.windowStart = now;
    b.count = 0;
  }
  if (b.count >= opts.max) {
    b.touchedAt = now;
    await saveBucket(key, b);
    return true;
  }
  b.count += 1;
  b.touchedAt = now;
  await saveBucket(key, b);
  return false;
}

export async function rateLimitExceededPair(
  identityId: string,
  scope: string,
  opts: { windowMs: number; max: number; globalMax: number },
): Promise<boolean> {
  const personal = await rateLimitExceeded(clientLimitKey(identityId, scope), {
    windowMs: opts.windowMs,
    max: opts.max,
  });
  const global = await rateLimitExceeded(globalLimitKey(scope), {
    windowMs: opts.windowMs,
    max: opts.globalMax,
  });
  return personal || global;
}

export async function isLocked(key: string): Promise<boolean> {
  const b = await loadBucket(key);
  return b.lockedUntil > Date.now();
}

export async function lockRemainingMs(key: string): Promise<number> {
  const b = await loadBucket(key);
  return Math.max(0, b.lockedUntil - Date.now());
}

export async function recordAuthFailure(
  key: string,
  opts: { maxFails: number; lockMs: number; windowMs?: number },
): Promise<{ locked: boolean; fails: number }> {
  const b = await loadBucket(key);
  if (opts.windowMs && Date.now() - b.windowStart > opts.windowMs) {
    b.windowStart = Date.now();
    b.fails = 0;
  }
  b.fails += 1;
  b.touchedAt = Date.now();
  if (b.fails >= opts.maxFails) {
    b.lockedUntil = Date.now() + opts.lockMs;
    b.fails = 0;
    await saveBucket(key, b);
    return { locked: true, fails: opts.maxFails };
  }
  await saveBucket(key, b);
  return { locked: false, fails: b.fails };
}

export async function clearFailures(key: string): Promise<void> {
  const b = await loadBucket(key);
  b.fails = 0;
  b.lockedUntil = 0;
  b.touchedAt = Date.now();
  await saveBucket(key, b);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

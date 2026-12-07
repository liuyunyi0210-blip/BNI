import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";

export const HOST_COOKIE = "bni_host";
const TTL_MS = 4 * 60 * 60 * 1000;
/** 主辦密碼最短長度（Secrets 的 HOST_PIN）。 */
export const HOST_PIN_MIN_LENGTH = 4;

function pinSecret(): string {
  return process.env.HOST_PIN?.trim() || "";
}

export function hostPinConfigured(): boolean {
  const secret = pinSecret();
  return secret.length >= HOST_PIN_MIN_LENGTH;
}

export function hostPinConfigError(): string | null {
  const secret = pinSecret();
  if (!secret) return "尚未設定主辦密碼（HOST_PIN）";
  if (secret.length < HOST_PIN_MIN_LENGTH) {
    return `主辦密碼至少 ${HOST_PIN_MIN_LENGTH} 字元，請在 Secrets 更新 HOST_PIN`;
  }
  return null;
}

let cachedKey: { pin: string; key: Buffer } | undefined;

/** 簽章金鑰由 PIN 經 scrypt 拉伸後衍生，即使工作階段 cookie 外洩也無法低成本離線猜 PIN。 */
function sessionKey(pin: string): Buffer {
  if (cachedKey?.pin !== pin) {
    cachedKey = { pin, key: scryptSync(pin, "bni-host-session-v2", 32) };
  }
  return cachedKey.key;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", sessionKey(secret)).update(payload).digest("base64url");
}

export function mintHostSession(now = Date.now()): string | null {
  const secret = pinSecret();
  if (secret.length < HOST_PIN_MIN_LENGTH) return null;
  const exp = String(now + TTL_MS);
  const payload = `v1.${exp}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyHostSession(token: string | undefined | null): boolean {
  const secret = pinSecret();
  if (!token || secret.length < HOST_PIN_MIN_LENGTH) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [ver, exp, sig] = parts;
  if (ver !== "v1") return false;
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  const payload = `${ver}.${exp}`;
  const expected = sign(payload, secret);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function readCookie(request: Request, name: string): string | null {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("=") || "");
  }
  return null;
}

export function requestHasHostSession(request: Request): boolean {
  return verifyHostSession(readCookie(request, HOST_COOKIE));
}

export function verifyHostPin(pin: string): boolean {
  const secret = pinSecret();
  if (secret.length < HOST_PIN_MIN_LENGTH) return false;
  const a = Buffer.from(String(pin || ""));
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function hostSessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" || Boolean(process.env.CURSOR_APP_ID);
  const parts = [
    `${HOST_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(TTL_MS / 1000)}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearHostSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" || Boolean(process.env.CURSOR_APP_ID);
  const parts = [`${HOST_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

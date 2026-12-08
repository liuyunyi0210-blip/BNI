import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";

export const HOST_COOKIE = "bni_host";
const TTL_MS = 4 * 60 * 60 * 1000;
/** 主辦密碼最短長度（Secrets 的 HOST_PIN）。公開站台需足夠抵抗線上猜測。 */
export const HOST_PIN_MIN_LENGTH = 12;

const WEAK_PIN_BLOCKLIST = new Set(
  [
    "password",
    "password123",
    "password1234",
    "123456789012",
    "012345678901",
    "111111111111",
    "000000000000",
    "qwertyuiopas",
    "abcdefghijkl",
    "hostpassword",
    "adminpassword",
    "bnihostpass1",
    "letmein12345",
  ].map((item) => item.toLowerCase()),
);

function pinSecret(): string {
  return process.env.HOST_PIN?.trim() || "";
}

function hasMixedCharset(pin: string): boolean {
  const hasLetter = /[A-Za-z]/.test(pin);
  const hasDigit = /\d/.test(pin);
  const hasOther = /[^A-Za-z0-9]/.test(pin);
  return [hasLetter, hasDigit, hasOther].filter(Boolean).length >= 2;
}

/** 檢查 HOST_PIN 是否達公開部署強度；回傳錯誤字串或 null。 */
export function assessHostPinStrength(pin: string): string | null {
  const secret = String(pin || "");
  if (!secret) return "尚未設定主辦密碼（HOST_PIN）";
  if (secret.length < HOST_PIN_MIN_LENGTH) {
    return `主辦密碼至少 ${HOST_PIN_MIN_LENGTH} 字元，請在 Secrets 更新 HOST_PIN`;
  }
  if (/^\s|\s$/.test(secret)) {
    return "主辦密碼首尾不可空白";
  }
  if (/^(.)\1+$/.test(secret)) {
    return "主辦密碼不可為同一字元重複";
  }
  if (/^(0123456789|9876543210|abcdefghijklmnopqrstuvwxyz)+$/i.test(secret)) {
    return "主辦密碼不可為簡單連續字元";
  }
  if (WEAK_PIN_BLOCKLIST.has(secret.toLowerCase())) {
    return "主辦密碼過於常見，請改用更強的密碼";
  }
  if (!hasMixedCharset(secret)) {
    return "主辦密碼需混用字母、數字或符號至少兩類";
  }
  return null;
}

export function hostPinConfigured(): boolean {
  return assessHostPinStrength(pinSecret()) === null;
}

export function hostPinConfigError(): string | null {
  return assessHostPinStrength(pinSecret());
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
  if (!hostPinConfigured()) return null;
  const secret = pinSecret();
  const exp = String(now + TTL_MS);
  const payload = `v1.${exp}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyHostSession(token: string | undefined | null): boolean {
  if (!hostPinConfigured()) return false;
  const secret = pinSecret();
  if (!token) return false;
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
  if (!hostPinConfigured()) return false;
  const secret = pinSecret();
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

import {
  clearHostSessionCookie,
  hostPinConfigError,
  hostSessionCookie,
  mintHostSession,
  verifyHostPin,
} from "../../../../lib/host-session";
import { assertSameSiteMutation } from "../../../../lib/request-guard";
import {
  appendRateCookie,
  clearFailures,
  clientLimitKey,
  globalLimitKey,
  isLocked,
  lockRemainingMs,
  rateIdentity,
  rateLimitExceededPair,
  recordAuthFailure,
  sleep,
} from "../../../../lib/rate-limit";

export const dynamic = "force-dynamic";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_PER_WINDOW = 10;
/** 全站總嘗試上限：即使清 cookie 換身分也難灌爆。 */
const LOGIN_GLOBAL_MAX = 30;
const LOGIN_MAX_FAILS = 5;
const LOGIN_LOCK_MS = 30 * 60 * 1000;
/** 全站失敗鎖定：防止清 cookie 繞過個人鎖定。 */
const LOGIN_GLOBAL_MAX_FAILS = 12;
const LOGIN_GLOBAL_LOCK_MS = 30 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>, extraCookies: string[] = []) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  for (const cookie of extraCookies) headers.append("set-cookie", cookie);
  appendRateCookie(headers, identity);
  return headers;
}

export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  const personalKey = clientLimitKey(identity.id, "host-login");
  const globalFailKey = globalLimitKey("host-login-fail");

  const configError = hostPinConfigError();
  if (configError) {
    return Response.json({ error: configError }, { status: 503, headers: headersFor(identity) });
  }

  // 沒有既有限速 cookie 時先簽發並要求重試，避免每次省略 cookie 就換新個人桶。
  if (identity.setCookie) {
    await sleep(200);
    return Response.json(
      { error: "請稍候再試一次主辦登入" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  if ((await isLocked(personalKey)) || (await isLocked(globalFailKey))) {
    const remain = Math.max(await lockRemainingMs(personalKey), await lockRemainingMs(globalFailKey));
    const mins = Math.ceil(remain / 60000);
    return Response.json(
      { error: `嘗試過多，請約 ${Math.max(mins, 1)} 分鐘後再試` },
      { status: 429, headers: headersFor(identity) },
    );
  }

  if (
    await rateLimitExceededPair(identity.id, "host-login", {
      windowMs: LOGIN_WINDOW_MS,
      max: LOGIN_MAX_PER_WINDOW,
      globalMax: LOGIN_GLOBAL_MAX,
    })
  ) {
    return Response.json(
      { error: "請求過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: { pin?: string } = {};
  try {
    body = (await request.json()) as { pin?: string };
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  if (!verifyHostPin(String(body.pin || ""))) {
    const personal = await recordAuthFailure(personalKey, {
      maxFails: LOGIN_MAX_FAILS,
      lockMs: LOGIN_LOCK_MS,
      windowMs: LOGIN_WINDOW_MS,
    });
    const global = await recordAuthFailure(globalFailKey, {
      maxFails: LOGIN_GLOBAL_MAX_FAILS,
      lockMs: LOGIN_GLOBAL_LOCK_MS,
      windowMs: LOGIN_WINDOW_MS,
    });
    await sleep(700 + Math.min(Math.max(personal.fails, global.fails), 6) * 450);
    const locked = personal.locked || global.locked;
    return Response.json(
      {
        error: locked
          ? "嘗試過多，主辦登入已暫時鎖定 30 分鐘"
          : "主辦密碼不正確",
      },
      { status: locked ? 429 : 401, headers: headersFor(identity) },
    );
  }

  await clearFailures(personalKey);
  await clearFailures(globalFailKey);
  const token = mintHostSession();
  if (!token) {
    return Response.json(
      { error: "無法建立主辦工作階段" },
      { status: 500, headers: headersFor(identity) },
    );
  }

  return Response.json(
    { ok: true },
    { status: 200, headers: headersFor(identity, [hostSessionCookie(token)]) },
  );
}

export async function DELETE(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  return Response.json(
    { ok: true },
    { status: 200, headers: headersFor(identity, [clearHostSessionCookie()]) },
  );
}

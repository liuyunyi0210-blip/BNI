import { getOpenMatchEvent, usesSharedEventBindCode } from "../../../../lib/match-events";
import { bindDeviceByRosterName } from "../../../../lib/match-sessions";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../../lib/rate-limit";
import { assertSameSiteMutation } from "../../../../lib/request-guard";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 訪客讀取目前場次是否改用全場共用綁定碼。不回傳碼本身。 */
export async function GET(request: Request) {
  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-bind-mode", {
      windowMs: WINDOW_MS,
      max: 60,
      globalMax: 2000,
    })
  ) {
    return Response.json(
      { error: "讀取過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const open = await getOpenMatchEvent();
  return Response.json(
    {
      ok: true,
      eventDate: open?.eventDate || null,
      eventTitle: open?.title || null,
      sharedBind: usesSharedEventBindCode(open?.eventDate),
    },
    { status: 200, headers: headersFor(identity) },
  );
}

/** 現場綁定：2027-01-06 須先報到，再用姓名＋全場共用碼；其他場次用姓名＋本人專屬綁定碼。 */
export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-bind", {
      windowMs: WINDOW_MS,
      max: 12,
      globalMax: 400,
    })
  ) {
    return Response.json(
      { error: "綁定過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: { name?: string; bindCode?: string };
  try {
    body = (await request.json()) as { name?: string; bindCode?: string };
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const result = await bindDeviceByRosterName(String(body.name || ""), String(body.bindCode || ""));
  if ("error" in result) {
    const status =
      result.error.includes("找不到")
        ? 404
        : result.error.includes("綁定碼不正確")
          ? 401
          : 400;
    return Response.json({ error: result.error }, { status, headers: headersFor(identity) });
  }

  return Response.json(
    { ok: true, name: result.name, editToken: result.editToken },
    { status: 200, headers: headersFor(identity) },
  );
}

import { requireAdmin } from "../../../../lib/auth";
import { getOpenMatchEvent, rotateOpenEventBindCode } from "../../../../lib/match-events";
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

/** 主辦讀取目前場次的全場綁定碼。 */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-bind-code-get", {
      windowMs: WINDOW_MS,
      max: 120,
      globalMax: 2000,
    })
  ) {
    return Response.json(
      { error: "讀取過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const open = await getOpenMatchEvent({ includeBindCode: true });
  if (!open) {
    return Response.json({ error: "目前沒有開啟的場次" }, { status: 400, headers: headersFor(identity) });
  }
  return Response.json(
    { ok: true, event: open, bindCode: open.bindCode || null },
    { status: 200, headers: headersFor(identity) },
  );
}

/** 主辦產生／更換目前場次的全場綁定碼。 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-bind-code", {
      windowMs: WINDOW_MS,
      max: 30,
      globalMax: 200,
    })
  ) {
    return Response.json(
      { error: "操作過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const result = await rotateOpenEventBindCode();
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400, headers: headersFor(identity) });
  }

  return Response.json(
    { ok: true, event: result.event, bindCode: result.event.bindCode },
    { status: 200, headers: headersFor(identity) },
  );
}

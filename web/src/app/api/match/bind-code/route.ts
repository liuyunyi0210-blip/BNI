import { requireAdmin } from "../../../../lib/auth";
import { rotateOpenEventBindCode } from "../../../../lib/match-events";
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

/** 主辦產生／更換目前開啟場次的現場綁定碼。 */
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

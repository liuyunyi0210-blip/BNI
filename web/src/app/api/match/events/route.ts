import { requireAdmin } from "../../../../lib/auth";
import {
  getOpenMatchEvent,
  listMatchEvents,
  openMatchEvent,
} from "../../../../lib/match-events";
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

/** 主辦讀取場次列表與目前開啟中的場次。 */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-events-get", {
      windowMs: WINDOW_MS,
      max: 240,
      globalMax: 4000,
    })
  ) {
    return Response.json(
      { error: "讀取過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const [events, open] = await Promise.all([
    listMatchEvents(30),
    getOpenMatchEvent({ includeBindCode: true }),
  ]);
  return Response.json(
    { ok: true, open, events },
    { status: 200, headers: headersFor(identity) },
  );
}

/** 主辦開啟新場次；前台之後會自動帶入這一場，不必讓會員選。 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-events-open", {
      windowMs: WINDOW_MS,
      max: 20,
      globalMax: 100,
    })
  ) {
    return Response.json(
      { error: "開啟場次過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: { eventDate?: string; title?: string };
  try {
    body = (await request.json()) as { eventDate?: string; title?: string };
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const result = await openMatchEvent(body);
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400, headers: headersFor(identity) });
  }
  return Response.json(
    { ok: true, event: result.event, closedIds: result.closedIds },
    { status: 201, headers: headersFor(identity) },
  );
}

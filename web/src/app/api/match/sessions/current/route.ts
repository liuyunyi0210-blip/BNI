import { requireAdmin } from "../../../../../lib/auth";
import { getLatestOpenMatchSessionForHost } from "../../../../../lib/match-sessions";
import { appendRateCookie, rateIdentity, rateLimitExceededPair } from "../../../../../lib/rate-limit";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 主辦讀取目前開啟場次最新一場媒合（含組別），用來打開已載入配對的媒合台。 */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-session-current", {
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

  const result = await getLatestOpenMatchSessionForHost();
  if (!result.ok) {
    const status = result.error === "目前沒有開啟的場次" ? 404 : 404;
    return Response.json(
      { error: result.error, eventTitle: result.eventTitle || "" },
      { status, headers: headersFor(identity) },
    );
  }

  return Response.json(
    {
      ok: true,
      eventId: result.eventId,
      eventTitle: result.eventTitle,
      eventDate: result.eventDate,
      session: result.session,
    },
    { status: 200, headers: headersFor(identity) },
  );
}

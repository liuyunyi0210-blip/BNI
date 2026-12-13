import { requireAdmin } from "../../../../../lib/auth";
import { clearOpenEventMatchResults } from "../../../../../lib/match-sessions";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../../../lib/rate-limit";
import { assertSameSiteMutation } from "../../../../../lib/request-guard";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 主辦清除目前開啟場次的媒合結果；前台組別會回到等待狀態。 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-session-clear", {
      windowMs: WINDOW_MS,
      max: 20,
      globalMax: 100,
    })
  ) {
    return Response.json(
      { error: "操作過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const result = await clearOpenEventMatchResults();
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400, headers: headersFor(identity) });
  }

  return Response.json(
    {
      ok: true,
      eventId: result.eventId,
      eventTitle: result.eventTitle,
      deletedSessions: result.deletedSessions,
    },
    { status: 200, headers: headersFor(identity) },
  );
}

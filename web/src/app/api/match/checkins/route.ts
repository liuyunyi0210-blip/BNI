import { setEventCheckIn } from "../../../../lib/checkins";
import { requireAdmin } from "../../../../lib/auth";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../../lib/rate-limit";
import { assertSameSiteMutation } from "../../../../lib/request-guard";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 主辦為目前開啟的場次勾選或取消現場報到。網路已報名不會被改動。 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "event-checkin", {
      windowMs: WINDOW_MS,
      max: 180,
      globalMax: 2000,
    })
  ) {
    return Response.json(
      { error: "報到操作過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: { name?: unknown; chapter?: unknown; checkedIn?: unknown };
  try {
    body = (await request.json()) as { name?: unknown; chapter?: unknown; checkedIn?: unknown };
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const result = await setEventCheckIn(body);
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400, headers: headersFor(identity) });
  }
  return Response.json(result, { status: 200, headers: headersFor(identity) });
}

import { getGroupForDevice } from "../../../../lib/match-sessions";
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

/** 登錄過的手機用自己的憑證取最新組別，不必掃結果碼。 */
export async function POST(request: Request) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-mine", {
      windowMs: WINDOW_MS,
      max: 600,
      globalMax: 40000,
    })
  ) {
    return Response.json(
      { error: "讀取過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: { editToken?: string };
  try {
    body = (await request.json()) as { editToken?: string };
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const result = await getGroupForDevice(String(body.editToken || ""));
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 401, headers: headersFor(identity) });
  }
  if (result.waiting) {
    return Response.json(
      {
        ok: true,
        waiting: true,
        name: result.name,
        eventTitle: result.eventTitle,
        eventDate: result.eventDate,
      },
      { status: 200, headers: headersFor(identity) },
    );
  }
  return Response.json(
    {
      ok: true,
      waiting: false,
      name: result.name,
      sessionId: result.sessionId,
      rounds: result.rounds,
      eventTitle: result.eventTitle,
      eventDate: result.eventDate,
    },
    { status: 200, headers: headersFor(identity) },
  );
}

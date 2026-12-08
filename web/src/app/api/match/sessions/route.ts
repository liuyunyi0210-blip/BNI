import { createMatchSession, normalizeModes } from "../../../../lib/match-sessions";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../../lib/rate-limit";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 建立現場媒合場次，供會員組別頁自動同步引薦。 */
export async function POST(request: Request) {
  const identity = rateIdentity(request);
  if (
    rateLimitExceededPair(identity.id, "match-session-create", {
      windowMs: WINDOW_MS,
      max: 30,
      globalMax: 200,
    })
  ) {
    return Response.json(
      { error: "建立場次過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: {
    title?: string;
    groupSize?: number;
    rounds?: number;
    modes?: unknown;
    plan?: unknown;
    roster?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const groupSize = Number(body.groupSize) || 4;
  const rounds = Number(body.rounds) || 3;
  const roster = Array.isArray(body.roster) ? body.roster : [];
  if (roster.length < 2) {
    return Response.json({ error: "名單至少兩人" }, { status: 400, headers: headersFor(identity) });
  }

  const created = await createMatchSession({
    title: body.title,
    groupSize,
    rounds,
    modes: normalizeModes(body.modes, rounds),
    plan: body.plan ?? {},
    roster,
  });

  return Response.json(
    { ok: true, id: created.id, modes: normalizeModes(body.modes, rounds) },
    { status: 201, headers: headersFor(identity) },
  );
}

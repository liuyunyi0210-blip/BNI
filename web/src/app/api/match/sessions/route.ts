import { requireAdmin } from "../../../../lib/auth";
import { createMatchSession, normalizeModes } from "../../../../lib/match-sessions";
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

/** 主辦建立現場媒合場次。同步憑證留在伺服器，不放進結果連結。 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-session-create", {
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
    devices?: unknown;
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
    devices: body.devices,
  });

  return Response.json(
    {
      ok: true,
      id: created.id,
      modes: normalizeModes(body.modes, rounds),
      eventId: created.eventId,
      eventTitle: created.eventTitle,
    },
    { status: 201, headers: headersFor(identity) },
  );
}

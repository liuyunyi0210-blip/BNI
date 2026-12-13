import { requireAdmin } from "../../../../../lib/auth";
import { getMatchSession, updateSessionCards } from "../../../../../lib/match-sessions";
import { appendRateCookie, rateIdentity, rateLimitExceededPair } from "../../../../../lib/rate-limit";
import { assertSameSiteMutation } from "../../../../../lib/request-guard";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 主辦讀取場次摘要（含出席名單）；訪客不可讀。 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-session-get", {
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

  const { id } = await context.params;
  const session = await getMatchSession(id);
  if (!session) {
    return Response.json({ error: "找不到這場媒合" }, { status: 404, headers: headersFor(identity) });
  }

  return Response.json({ ok: true, session }, { status: 200, headers: headersFor(identity) });
}

/** 主持改組長後更新這一場的個人組別，前台手機會在下一次讀取時看到。 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-session-cards", {
      windowMs: WINDOW_MS,
      max: 120,
      globalMax: 2000,
    })
  ) {
    return Response.json(
      { error: "更新過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: { cards?: unknown; rosterAdd?: unknown };
  try {
    body = (await request.json()) as { cards?: unknown; rosterAdd?: unknown };
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const { id } = await context.params;
  const result = await updateSessionCards(id, body.cards, body.rosterAdd);
  if ("error" in result) {
    const status = result.error === "找不到這場媒合" ? 404 : 400;
    return Response.json({ error: result.error }, { status, headers: headersFor(identity) });
  }
  return Response.json(
    {
      ok: true,
      cards: result.cards,
      roster: result.roster,
      rosterAdded: result.rosterAdded,
    },
    { status: 200, headers: headersFor(identity) },
  );
}

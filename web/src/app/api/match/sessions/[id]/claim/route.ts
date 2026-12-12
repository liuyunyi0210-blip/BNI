import { redeemMemberDevice } from "../../../../../../lib/match-sessions";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../../../../lib/rate-limit";
import { assertSameSiteMutation } from "../../../../../../lib/request-guard";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 會員用自己手機上的登錄鑰匙兌換同步憑證。結果連結本身不能兌換。 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-session-claim", {
      windowMs: WINDOW_MS,
      max: 60,
      globalMax: 1200,
    })
  ) {
    return Response.json(
      { error: "兌換過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const { id } = await context.params;
  let body: { name?: string; deviceKey?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const result = await redeemMemberDevice(id, String(body.name || ""), String(body.deviceKey || ""));
  if ("error" in result) {
    const status =
      result.error === "找不到這場媒合"
        ? 404
        : result.error.includes("無效") || result.error.includes("缺少")
          ? 401
          : 400;
    return Response.json({ error: result.error }, { status, headers: headersFor(identity) });
  }

  return Response.json(
    { ok: true, name: result.name, token: result.token },
    { status: 200, headers: headersFor(identity) },
  );
}

import { requireAdmin } from "../../../../../../lib/auth";
import {
  addHostFeedbackEdges,
  clearMatchFeedback,
  listMatchFeedback,
  replaceReporterFeedback,
  replaceReporterFeedbackForDevice,
  type MatchFeedbackEdge,
  type MatchFeedbackEntry,
} from "../../../../../../lib/match-sessions";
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

/** 主持讀取引薦統計：需主辦登入。 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-feedback-get", {
      windowMs: WINDOW_MS,
      max: 360,
      globalMax: 6000,
    })
  ) {
    return Response.json(
      { error: "讀取過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const { id } = await context.params;
  const listed = await listMatchFeedback(id);
  return Response.json({ ok: true, ...listed }, { status: 200, headers: headersFor(identity) });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-feedback-post", {
      windowMs: WINDOW_MS,
      max: 240,
      globalMax: 4000,
    })
  ) {
    return Response.json(
      { error: "同步過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const { id } = await context.params;
  let body: {
    name?: string;
    token?: string;
    deviceToken?: string;
    entries?: MatchFeedbackEntry[];
    edges?: MatchFeedbackEdge[];
    source?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const MAX_FEEDBACK_ITEMS = 48;

  if (body.source === "host" && Array.isArray(body.edges)) {
    const admin = await requireAdmin(request);
    if (admin instanceof Response) return admin;
    const blocked = assertSameSiteMutation(request);
    if (blocked) return blocked;
    if (body.edges.length > MAX_FEEDBACK_ITEMS) {
      return Response.json(
        { error: `一次最多送 ${MAX_FEEDBACK_ITEMS} 筆引薦` },
        { status: 400, headers: headersFor(identity) },
      );
    }
    const result = await addHostFeedbackEdges(id, body.edges);
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: 404, headers: headersFor(identity) });
    }
    return Response.json({ ok: true, ...result }, { status: 200, headers: headersFor(identity) });
  }

  const name = String(body.name || "").trim();
  const token = String(body.token || "").trim();
  const deviceToken = String(body.deviceToken || "").trim();
  const entries = Array.isArray(body.entries) ? body.entries.slice(0, MAX_FEEDBACK_ITEMS) : [];
  if (Array.isArray(body.entries) && body.entries.length > MAX_FEEDBACK_ITEMS) {
    return Response.json(
      { error: `一次最多送 ${MAX_FEEDBACK_ITEMS} 筆引薦` },
      { status: 400, headers: headersFor(identity) },
    );
  }
  if (deviceToken) {
    const blocked = assertSameSiteMutation(request);
    if (blocked) return blocked;
  }
  const result = deviceToken
    ? await replaceReporterFeedbackForDevice(id, deviceToken, name, entries)
    : await replaceReporterFeedback(id, name, token, entries);
  if ("error" in result) {
    const status =
      result.error === "找不到這場媒合"
        ? 404
        : result.error === "同步憑證無效" ||
            result.error === "缺少個人同步憑證" ||
            result.error === "這支手機還沒有登錄憑證"
          ? 401
          : 400;
    return Response.json({ error: result.error }, { status, headers: headersFor(identity) });
  }
  return Response.json({ ok: true, ...result }, { status: 200, headers: headersFor(identity) });
}

/** 清空引薦：需主辦登入。 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-feedback-clear", {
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

  const { id } = await context.params;
  const result = await clearMatchFeedback(id);
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 404, headers: headersFor(identity) });
  }
  return Response.json({ ok: true, ...result }, { status: 200, headers: headersFor(identity) });
}

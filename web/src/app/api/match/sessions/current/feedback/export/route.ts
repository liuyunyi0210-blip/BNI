import { requireAdmin } from "../../../../../../../lib/auth";
import { getLatestOpenMatchSessionForHost } from "../../../../../../../lib/match-sessions";
import { csvContentDisposition, referralExportPayload } from "../../../../../../../lib/referral-export";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../../../../../lib/rate-limit";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({
    "content-type": "text/csv; charset=utf-8",
    "cache-control": "private, no-store",
  });
  appendRateCookie(headers, identity);
  return headers;
}

function readRound(url: URL): number | undefined {
  const raw = url.searchParams.get("round");
  if (!raw || raw === "all") return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 8) return undefined;
  return n;
}

/** 主辦匯出「目前開啟場次」最新一場媒合的引薦 CSV。 */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-feedback-export", {
      windowMs: WINDOW_MS,
      max: 60,
      globalMax: 800,
    })
  ) {
    return Response.json(
      { error: "匯出過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const latest = await getLatestOpenMatchSessionForHost();
  if (!latest.ok) {
    return Response.json(
      { error: latest.error || "目前沒有可匯出的媒合場次" },
      { status: 404, headers: headersFor(identity) },
    );
  }

  const round = readRound(new URL(request.url));
  const built = await referralExportPayload(latest.session.id, round);
  if ("error" in built) {
    return Response.json({ error: built.error }, { status: built.status, headers: headersFor(identity) });
  }

  const headers = headersFor(identity);
  headers.set("content-disposition", csvContentDisposition(built.filename));
  return new Response(built.csv, { status: 200, headers });
}
import { requireAdmin } from "../../../../lib/auth";
import { getOpenMatchEvent } from "../../../../lib/match-events";
import { listCheckedInPersonBindCodes } from "../../../../lib/person-bind-codes";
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

/** 主辦讀取本場已報到者的專屬綁定碼（口頭告知或對照用）。 */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "person-bind-codes", {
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

  const open = await getOpenMatchEvent();
  if (!open) {
    return Response.json({ error: "目前沒有開啟的場次" }, { status: 400, headers: headersFor(identity) });
  }

  const people = await listCheckedInPersonBindCodes(open.id);
  return Response.json({ ok: true, event: open, people }, { status: 200, headers: headersFor(identity) });
}
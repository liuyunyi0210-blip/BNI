import { createMember, listMembers, listPublicMembers } from "../../../lib/members";
import { requireAdmin } from "../../../lib/auth";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../lib/rate-limit";
import { assertSameSiteMutation } from "../../../lib/request-guard";

export const dynamic = "force-dynamic";

const PUBLIC_LIST_WINDOW_MS = 60 * 1000;
const PUBLIC_LIST_MAX_PER_MINUTE = 12;
const PUBLIC_LIST_GLOBAL_MAX_PER_MINUTE = 240;

function readNumber(value: string | null, fallback: number) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("admin") === "1") {
    const identity = await requireAdmin(request);
    if (identity instanceof Response) return identity;
    const q = url.searchParams.get("q") || undefined;
    const chapter = url.searchParams.get("chapter") || undefined;
    const registeredOnly = url.searchParams.get("registered") === "1";
    const checkedInOnly = url.searchParams.get("checked_in") === "1";
    const rows = await listMembers({ q, chapter, includeInactive: false, registeredOnly, checkedInOnly });
    return Response.json(
      { members: rows, sample: !process.env.DATABASE_URL },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "public-members", {
      windowMs: PUBLIC_LIST_WINDOW_MS,
      max: PUBLIC_LIST_MAX_PER_MINUTE,
      globalMax: PUBLIC_LIST_GLOBAL_MAX_PER_MINUTE,
    })
  ) {
    const headers = new Headers({ "cache-control": "no-store" });
    appendRateCookie(headers, identity);
    return Response.json({ error: "查詢過於頻繁，請稍後再試" }, { status: 429, headers });
  }
  const q = url.searchParams.get("q") || undefined;
  const chapter = url.searchParams.get("chapter") || undefined;
  const limit = Math.max(1, Math.min(100, readNumber(url.searchParams.get("limit"), 50)));
  const offset = Math.max(0, readNumber(url.searchParams.get("offset"), 0));
  const rows = await listPublicMembers({ q, chapter, limit, offset });
  const members = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  const headers = new Headers({ "cache-control": "no-store" });
  appendRateCookie(headers, identity);
  return Response.json(
    {
      members,
      hasMore,
      nextOffset: hasMore ? offset + members.length : null,
      sample: !process.env.DATABASE_URL,
    },
    { headers },
  );
}

export async function POST(request: Request) {
  const identity = await requireAdmin(request);
  if (identity instanceof Response) return identity;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400 });
  }
  const result = await createMember((body ?? {}) as Parameters<typeof createMember>[0]);
  if ("error" in result) return Response.json(result, { status: 400 });
  return Response.json({ member: result }, { status: 201, headers: { "cache-control": "private, no-store" } });
}

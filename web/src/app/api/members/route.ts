import { countMembersByChapter, createMember, listMembers } from "../../../lib/members";
import { requireAdmin } from "../../../lib/auth";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../lib/rate-limit";

export const dynamic = "force-dynamic";

const PUBLIC_LIST_WINDOW_MS = 60 * 1000;
const PUBLIC_LIST_MAX_PER_MINUTE = 12;
const PUBLIC_LIST_GLOBAL_MAX_PER_MINUTE = 240;

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("admin") === "1") {
    const identity = await requireAdmin(request);
    if (identity instanceof Response) return identity;
    const q = url.searchParams.get("q") || undefined;
    const chapter = url.searchParams.get("chapter") || undefined;
    const rows = await listMembers({ q, chapter, includeInactive: false });
    return Response.json(
      { members: rows, sample: !process.env.DATABASE_URL },
      { headers: { "cache-control": "private, no-store" } },
    );
  }

  const identity = rateIdentity(request);
  if (
    rateLimitExceededPair(identity.id, "public-members", {
      windowMs: PUBLIC_LIST_WINDOW_MS,
      max: PUBLIC_LIST_MAX_PER_MINUTE,
      globalMax: PUBLIC_LIST_GLOBAL_MAX_PER_MINUTE,
    })
  ) {
    const headers = new Headers({ "cache-control": "no-store" });
    appendRateCookie(headers, identity);
    return Response.json({ error: "查詢過於頻繁，請稍後再試" }, { status: 429, headers });
  }
  const summary = await countMembersByChapter();
  const headers = new Headers({ "cache-control": "no-store" });
  appendRateCookie(headers, identity);
  return Response.json(
    {
      public: true,
      total: summary.reduce((sum, row) => sum + row.count, 0),
      chapters: summary,
      sample: !process.env.DATABASE_URL,
    },
    { headers },
  );
}

export async function POST(request: Request) {
  const identity = await requireAdmin(request);
  if (identity instanceof Response) return identity;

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

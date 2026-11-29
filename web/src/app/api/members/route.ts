import { createMember, listMembers } from "../../../lib/members";
import { requireAdmin } from "../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q") || undefined;
  const chapter = url.searchParams.get("chapter") || undefined;
  const includeInactive = false;
  const rows = await listMembers({ q, chapter, includeInactive });
  return Response.json(
    { members: rows, sample: !process.env.DATABASE_URL },
    { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" } },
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

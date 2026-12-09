import { requireAdmin } from "../../../../lib/auth";
import { assertSameSiteMutation } from "../../../../lib/request-guard";
import { clearAllPending } from "../../../../lib/submissions";

export const dynamic = "force-dynamic";

/** 主辦清空全部待審（不寫入正式名單）。 */
export async function POST(request: Request) {
  const identity = await requireAdmin(request);
  if (identity instanceof Response) return identity;

  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  let body: { confirm?: boolean } = {};
  try {
    body = (await request.json()) as { confirm?: boolean };
  } catch {
    body = {};
  }
  if (body.confirm !== true) {
    return Response.json({ error: "請確認後再清空待審" }, { status: 400 });
  }

  const result = await clearAllPending();
  return Response.json(
    { ok: true, ...result },
    { headers: { "cache-control": "private, no-store" } },
  );
}

import { requireAdmin } from "../../../../lib/auth";
import { assertSameSiteMutation } from "../../../../lib/request-guard";
import { approveAllPending } from "../../../../lib/submissions";

export const dynamic = "force-dynamic";

/** 主辦一鍵核准全部待審（須明示操作，不在頁面載入時自動呼叫）。 */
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
    return Response.json({ error: "請確認後再全部核准" }, { status: 400 });
  }

  const result = await approveAllPending();
  return Response.json(
    { ok: true, ...result },
    { headers: { "cache-control": "private, no-store" } },
  );
}

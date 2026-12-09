import { requireAdmin } from "../../../../lib/auth";
import { approveAllPending } from "../../../../lib/submissions";

export const dynamic = "force-dynamic";

/** 主辦一鍵核准全部待審（須明示操作，不在頁面載入時自動呼叫）。 */
export async function POST(request: Request) {
  const identity = await requireAdmin(request);
  if (identity instanceof Response) return identity;

  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "拒絕跨站請求" }, { status: 403 });
  }

  const result = await approveAllPending();
  return Response.json(
    { ok: true, ...result },
    { headers: { "cache-control": "private, no-store" } },
  );
}

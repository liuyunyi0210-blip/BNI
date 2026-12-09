import { requireAdmin } from "../../../../lib/auth";
import { approveAllPending } from "../../../../lib/submissions";

export const dynamic = "force-dynamic";

/** 主辦自動／一鍵核准全部待審。 */
export async function POST(request: Request) {
  const identity = await requireAdmin(request);
  if (identity instanceof Response) return identity;

  const result = await approveAllPending();
  return Response.json(
    { ok: true, ...result },
    { headers: { "cache-control": "private, no-store" } },
  );
}

/**
 * Cookie 工作階段的狀態變更防護。
 * 允許 Sec-Fetch-Site: same-origin / none；
 * 無此標頭時，拒絕缺少或為 null 的 Origin。
 */
export function assertSameSiteMutation(request: Request): Response | null {
  const site = String(request.headers.get("sec-fetch-site") || "").toLowerCase();
  if (site === "same-origin" || site === "none") return null;
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "拒絕跨站請求" }, { status: 403, headers: { "cache-control": "private, no-store" } });
  }

  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    return Response.json({ error: "拒絕跨站請求" }, { status: 403, headers: { "cache-control": "private, no-store" } });
  }
  return null;
}

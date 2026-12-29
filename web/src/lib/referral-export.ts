import { getMatchSession, listMatchFeedback, referralFeedbackToCsv } from "./match-sessions";

function safeFilePart(title: string): string {
  return title.replace(/[^\w\u4e00-\u9fff-]+/g, "-").slice(0, 40) || "session";
}

/** 標頭只能放 Latin-1；場次標題多為中文，檔名要用 RFC 5987 編碼，否則整個匯出會 500。 */
export function csvContentDisposition(filename: string): string {
  return `attachment; filename="bni-referrals.csv"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export async function referralExportPayload(
  sessionId: string,
  round?: number,
): Promise<
  | { ok: true; csv: string; filename: string }
  | { error: string; status: 404 | 400 }
> {
  const session = await getMatchSession(sessionId);
  if (!session) {
    return { error: "找不到這場媒合，請先「打開目前配對」再匯出", status: 404 };
  }
  const listed = await listMatchFeedback(sessionId);
  const csv = referralFeedbackToCsv(listed.edges, { round });
  const suffix = round != null ? `-r${round}` : "";
  const filename = `bni-referrals-${safeFilePart(session.title)}${suffix}.csv`;
  return { ok: true, csv, filename };
}
import { sql } from "./db";
import {
  eventBindCodesMatch,
  getOpenMatchEvent,
  normalizeEventBindCode,
  usesSharedEventBindCode,
} from "./match-events";

function clean(text: unknown, max = 40): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function shortNameEquals(a: string, b: string): boolean {
  return clean(a, 20).toLowerCase() === clean(b, 20).toLowerCase();
}

/**
 * 2027-01-06 全場共用綁定碼：須先由主辦報到，姓名須在本場名單，碼須與場次共用碼一致。
 * 中文碼不會被英數正規化清掉。未報到不能綁定。
 */
export async function verifySharedEventBindCode(
  rawName: string,
  rawCode: string,
): Promise<{ ok: true; eventId: number; name: string } | { error: string }> {
  const typed = clean(rawName, 40);
  const short = clean(typed, 20);
  if (!short) return { error: "請輸入姓名" };
  if (short.length < 2) return { error: "姓名至少兩個字" };

  const provided = normalizeEventBindCode(rawCode);
  if (!provided) return { error: "請輸入主辦提供的綁定碼" };

  const event = await getOpenMatchEvent({ includeBindCode: true });
  if (!event) return { error: "目前沒有開啟的場次" };
  if (!usesSharedEventBindCode(event.eventDate)) {
    return { error: "目前場次不是全場共用綁定碼" };
  }
  if (!event.bindCode) return { error: "主辦尚未設定現場綁定碼，請稍候再試" };
  if (!eventBindCodesMatch(event.bindCode, provided)) {
    return { error: "綁定碼不正確，請向主辦確認後再試" };
  }

  const members = await sql<{ name: string }>(
    `select name from members
     where active = true
     order by registered desc, updated_at desc
     limit 800`,
  );
  const member = members.find((row) => shortNameEquals(row.name, short));
  if (!member) {
    return { error: "目前場次名單找不到這個姓名，請確認後再試" };
  }

  const checkins = await sql<{ name_key: string }>(
    `select distinct name_key from event_checkins where event_id = $1`,
    [event.id],
  );
  const checked = checkins.find((row) => shortNameEquals(row.name_key, short));
  if (!checked) {
    return { error: "這個人尚未報到本場，請先請主辦現場報到" };
  }
  return { ok: true, eventId: event.id, name: clean(member.name, 40) };
}

import { sql } from "./db";
import {
  bindCodesMatch,
  getOpenMatchEvent,
  normalizeBindCode,
  type MatchEvent,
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
 * 全場共用綁定碼：驗證主辦碼後，再確認姓名在已報到／本場名單／已登錄會員中。
 */
export async function verifyRoomBindCode(
  rawName: string,
  rawCode: string,
): Promise<{ ok: true; event: MatchEvent; name: string } | { error: string }> {
  const typed = clean(rawName, 40);
  const short = clean(typed, 20);
  if (!short) return { error: "請輸入姓名" };
  if (short.length < 2) return { error: "姓名至少兩個字" };

  const provided = normalizeBindCode(rawCode);
  if (provided.length < 4) return { error: "請輸入主辦提供的綁定碼" };

  const event = await getOpenMatchEvent({ includeBindCode: true });
  if (!event) return { error: "目前沒有開啟的場次" };
  if (!event.bindCode) return { error: "主辦尚未開啟現場綁定碼，請稍候再試" };
  if (!bindCodesMatch(event.bindCode, provided)) {
    return { error: "綁定碼不正確，請向主辦確認後再試" };
  }

  const checkins = await sql<{ name_key: string }>(
    `select distinct name_key from event_checkins where event_id = $1`,
    [event.id],
  );
  const checked = checkins.find((row) => clean(row.name_key, 20).toLowerCase() === short.toLowerCase());
  if (checked) {
    const members = await sql<{ name: string }>(
      `select name from members where active = true order by updated_at desc limit 800`,
    );
    const member = members.find((row) => shortNameEquals(row.name, short));
    return { ok: true, event, name: clean(member?.name || typed, 40) };
  }

  const sessions = await sql<{ roster_json: unknown }>(
    `select roster_json from match_sessions
     where event_id = $1
     order by created_at desc
     limit 1`,
    [event.id],
  );
  const rosterRaw = sessions[0]?.roster_json;
  const roster = Array.isArray(rosterRaw)
    ? rosterRaw.map((name) => clean(name, 20)).filter(Boolean)
    : typeof rosterRaw === "string"
      ? (() => {
          try {
            const parsed = JSON.parse(rosterRaw) as unknown;
            return Array.isArray(parsed) ? parsed.map((name) => clean(name, 20)).filter(Boolean) : [];
          } catch {
            return [] as string[];
          }
        })()
      : [];
  const onRoster = roster.find((name) => shortNameEquals(name, short));
  if (onRoster) return { ok: true, event, name: clean(onRoster, 40) };

  const members = await sql<{ name: string }>(
    `select name from members
     where active = true and registered = true
     order by updated_at desc
     limit 500`,
  );
  const hits = members.filter((row) => shortNameEquals(row.name, short));
  if (!hits.length) {
    return { error: "目前場次名單找不到這個姓名，請確認後再試" };
  }
  return { ok: true, event, name: clean(hits[0].name, 40) };
}

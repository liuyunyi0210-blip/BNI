import { sql } from "./db";
import { canonicalChapter } from "./constants";
import { getOpenMatchEvent, type MatchEvent } from "./match-events";
import { removePersonBindCode, upsertPersonBindCode } from "./person-bind-codes";

function clean(value: unknown, max = 40): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/**
 * 與名單查詢的 checked_in 條件對齊：收空白、去掉結尾「分會」、轉小寫。
 */
export function attendanceKey(
  name: unknown,
  chapter: unknown,
): { nameKey: string; chapterKey: string; name: string; chapter: string } | { error: string } {
  const displayName = clean(name, 40);
  const displayChapter = canonicalChapter(clean(chapter, 40));
  if (!displayName) return { error: "請提供姓名" };
  return {
    name: displayName,
    chapter: displayChapter,
    nameKey: displayName.toLowerCase(),
    chapterKey: displayChapter.toLowerCase(),
  };
}

export async function setEventCheckIn(input: {
  name?: unknown;
  chapter?: unknown;
  checkedIn?: unknown;
}): Promise<
  | {
      ok: true;
      checkedIn: boolean;
      event: MatchEvent;
      name: string;
      chapter: string;
      personalBindCode?: string | null;
    }
  | { error: string }
> {
  if (typeof input.checkedIn !== "boolean") return { error: "請指定是否報到" };
  const key = attendanceKey(input.name, input.chapter);
  if ("error" in key) return key;

  const event = await getOpenMatchEvent({ includeBindCode: true });
  if (!event) return { error: "目前沒有開啟中的場次，無法報到" };

  let personalBindCode: string | null = null;
  if (input.checkedIn) {
    await sql(
      `insert into event_checkins (event_id, name_key, chapter_key)
       values ($1, $2, $3)
       on conflict (event_id, name_key, chapter_key) do nothing`,
      [event.id, key.nameKey, key.chapterKey],
    );
    personalBindCode = (await upsertPersonBindCode(event.id, key.nameKey, key.name)) || null;
  } else {
    await sql(
      `delete from event_checkins
       where event_id = $1 and name_key = $2 and chapter_key = $3`,
      [event.id, key.nameKey, key.chapterKey],
    );
    await removePersonBindCode(event.id, key.nameKey);
  }

  return {
    ok: true,
    checkedIn: input.checkedIn,
    event,
    name: key.name,
    chapter: key.chapter,
    personalBindCode,
  };
}

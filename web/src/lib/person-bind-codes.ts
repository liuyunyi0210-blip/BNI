import { sql } from "./db";
import { getOpenMatchEvent } from "./match-events";
import { bindCodesMatch, newBindCode, normalizeBindCode } from "./match-events";
import { attendanceKey } from "./checkins";

function clean(text: unknown, max = 40): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function shortNameEquals(a: string, b: string): boolean {
  return clean(a, 20).toLowerCase() === clean(b, 20).toLowerCase();
}

/** 報到時為此人產生／更新專屬綁定碼（全場共用碼不再用於綁定）。 */
export async function upsertPersonBindCode(
  eventId: number,
  nameKey: string,
  displayName: string,
): Promise<string> {
  const key = clean(nameKey, 80).toLowerCase();
  const name = clean(displayName, 40);
  if (!eventId || !key || !name) return "";

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = newBindCode();
    try {
      const rows = await sql<{ code: string }>(
        `insert into event_bind_tokens (event_id, name_key, display_name, code)
         values ($1, $2, $3, $4)
         on conflict (event_id, name_key) do update
           set display_name = excluded.display_name,
               code = excluded.code,
               created_at = now()
         returning code`,
        [eventId, key, name, code],
      );
      const saved = normalizeBindCode(rows[0]?.code);
      if (saved) return saved;
    } catch {
      // code collision on (event_id, code) — retry
    }
  }
  return "";
}

export async function removePersonBindCode(eventId: number, nameKey: string): Promise<void> {
  const key = clean(nameKey, 80).toLowerCase();
  if (!eventId || !key) return;
  await sql(`delete from event_bind_tokens where event_id = $1 and name_key = $2`, [eventId, key]);
}

export type PersonBindRow = {
  name: string;
  chapter: string;
  bindCode: string;
};

/** 主辦讀取本場已報到者的專屬綁定碼。缺碼者會補發（舊資料相容）。 */
export async function listCheckedInPersonBindCodes(eventId: number): Promise<PersonBindRow[]> {
  const checkins = await sql<{ name_key: string; chapter_key: string }>(
    `select distinct name_key, chapter_key
     from event_checkins
     where event_id = $1`,
    [eventId],
  );
  for (const row of checkins) {
    const members = await sql<{ name: string }>(
      `select name from members where active = true and lower(name) = $1 limit 3`,
      [row.name_key],
    );
    const pending = await sql<{ name: string }>(
      `select name from member_submissions where status in ('pending','approved') and lower(name) = $1 limit 3`,
      [row.name_key],
    );
    const display = clean(members[0]?.name || pending[0]?.name || row.name_key, 40);
    await upsertPersonBindCode(eventId, row.name_key, display);
  }

  const rows = await sql<{ display_name: string; chapter_key: string; code: string }>(
    `select t.display_name, c.chapter_key, t.code
     from event_bind_tokens t
     inner join event_checkins c
       on c.event_id = t.event_id and c.name_key = t.name_key
     where t.event_id = $1
     order by c.chapter_key, t.display_name`,
    [eventId],
  );
  return rows.map((row) => ({
    name: clean(row.display_name, 40),
    chapter: clean(row.chapter_key, 40),
    bindCode: normalizeBindCode(row.code),
  }));
}

/**
 * 會員綁定：姓名須與專屬碼一致，且該人須已報到本場。
 */
export async function verifyPersonBindCode(
  rawName: string,
  rawCode: string,
): Promise<{ ok: true; eventId: number; name: string } | { error: string }> {
  const typed = clean(rawName, 40);
  const short = clean(typed, 20);
  if (!short) return { error: "請輸入姓名" };
  if (short.length < 2) return { error: "姓名至少兩個字" };

  const provided = normalizeBindCode(rawCode);
  if (provided.length < 4) return { error: "請輸入主辦提供給你的綁定碼" };

  const event = await getOpenMatchEvent();
  if (!event) return { error: "目前沒有開啟的場次" };

  const rows = await sql<{ display_name: string; name_key: string; code: string }>(
    `select display_name, name_key, code
     from event_bind_tokens
     where event_id = $1 and code = $2
     limit 1`,
    [event.id, provided],
  );
  const hit = rows[0];
  if (!hit || !bindCodesMatch(hit.code, provided)) {
    return { error: "綁定碼不正確，請向主辦確認後再試" };
  }
  if (!shortNameEquals(hit.display_name, short)) {
    return { error: "姓名與綁定碼不符，請確認是否輸入自己的名字" };
  }

  const checked = await sql<{ name_key: string }>(
    `select name_key from event_checkins where event_id = $1 and name_key = $2 limit 1`,
    [event.id, hit.name_key],
  );
  if (!checked.length) {
    return { error: "這個人尚未報到本場，請先請主辦現場報到" };
  }

  return { ok: true, eventId: event.id, name: clean(hit.display_name, 40) };
}

/** 主辦手動補碼：依姓名＋分會鍵建立（若尚未報到則不建立）。 */
export async function ensureBindCodeForAttendance(
  rawName: unknown,
  rawChapter: unknown,
): Promise<string | null> {
  const key = attendanceKey(rawName, rawChapter);
  if ("error" in key) return null;
  const event = await getOpenMatchEvent();
  if (!event) return null;
  const checked = await sql<{ name_key: string }>(
    `select name_key from event_checkins
     where event_id = $1 and name_key = $2 and chapter_key = $3
     limit 1`,
    [event.id, key.nameKey, key.chapterKey],
  );
  if (!checked.length) return null;
  const code = await upsertPersonBindCode(event.id, key.nameKey, key.name);
  return code || null;
}
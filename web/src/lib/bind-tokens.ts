import { sql } from "./db";
import {
  bindCodesMatch,
  getOpenMatchEvent,
  newBindCode,
  normalizeBindCode,
  type MatchEvent,
} from "./match-events";

export type BindTokenRow = {
  name: string;
  code: string;
};

function clean(text: unknown, max = 40): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/**
 * 主辦依目前場次「已報到」名單，為每人產生／更新一組綁定碼。
 */
export async function issueBindTokensForOpenEvent(): Promise<
  | { ok: true; event: MatchEvent; tokens: BindTokenRow[] }
  | { error: string }
> {
  const event = await getOpenMatchEvent();
  if (!event) return { error: "目前沒有開啟的場次" };

  const checkins = await sql<{ name_key: string }>(
    `select distinct name_key
     from event_checkins
     where event_id = $1
     order by name_key`,
    [event.id],
  );
  if (!checkins.length) {
    return { error: "目前還沒有已報到的人，請先到現場報到勾選後再產生綁定碼" };
  }

  const members = await sql<{ name: string }>(
    `select name from members where active = true order by updated_at desc limit 800`,
  );

  const used = new Set<string>();
  const tokens: BindTokenRow[] = [];

  for (const row of checkins) {
    const nameKey = clean(row.name_key, 40).toLowerCase();
    if (!nameKey) continue;
    const member = members.find((item) => clean(item.name, 40).toLowerCase() === nameKey);
    const displayName = clean(member?.name || row.name_key, 40);
    let code = "";
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = newBindCode();
      if (!used.has(candidate)) {
        code = candidate;
        break;
      }
    }
    if (!code) return { error: "無法產生足夠的綁定碼，請再試一次" };
    used.add(code);
    await sql(
      `insert into event_bind_tokens (event_id, name_key, display_name, code)
       values ($1, $2, $3, $4)
       on conflict (event_id, name_key)
       do update set display_name = excluded.display_name, code = excluded.code, created_at = now()`,
      [event.id, nameKey, displayName, code],
    );
    tokens.push({ name: displayName, code });
  }

  tokens.sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
  return { ok: true, event, tokens };
}

/** 主辦讀取目前場次已產生的綁定碼列表。 */
export async function listBindTokensForOpenEvent(): Promise<
  | { ok: true; event: MatchEvent; tokens: BindTokenRow[] }
  | { error: string }
> {
  const event = await getOpenMatchEvent();
  if (!event) return { error: "目前沒有開啟的場次" };
  const rows = await sql<{ display_name: string; code: string }>(
    `select display_name, code
     from event_bind_tokens
     where event_id = $1
     order by display_name`,
    [event.id],
  );
  return {
    ok: true,
    event,
    tokens: rows.map((row) => ({
      name: clean(row.display_name, 40),
      code: normalizeBindCode(row.code),
    })),
  };
}

/**
 * 用「姓名＋個人綁定碼」驗證是否可綁定本場。
 * 綁定碼須對應該姓名，且該人須已報到。
 */
export async function verifyPersonalBindCode(
  rawName: string,
  rawCode: string,
): Promise<{ ok: true; event: MatchEvent; name: string; nameKey: string } | { error: string }> {
  const typed = clean(rawName, 40);
  const short = clean(typed, 20);
  if (!short) return { error: "請輸入姓名" };
  if (short.length < 2) return { error: "姓名至少兩個字" };

  const provided = normalizeBindCode(rawCode);
  if (provided.length < 4) return { error: "請輸入主辦提供的綁定碼" };

  const event = await getOpenMatchEvent();
  if (!event) return { error: "目前沒有開啟的場次" };

  const rows = await sql<{ name_key: string; display_name: string; code: string }>(
    `select name_key, display_name, code
     from event_bind_tokens
     where event_id = $1`,
    [event.id],
  );
  if (!rows.length) return { error: "主辦尚未產生現場綁定碼，請稍候再試" };

  const hit = rows.find((row) => bindCodesMatch(row.code, provided));
  if (!hit) return { error: "綁定碼不正確，請向主辦確認後再試" };

  const expectedKey = clean(hit.name_key, 40).toLowerCase();
  const providedKey = short.toLowerCase();
  const displayKey = clean(hit.display_name, 20).toLowerCase();
  if (providedKey !== expectedKey && providedKey !== displayKey) {
    return { error: "姓名與綁定碼不相符，請向主辦確認後再試" };
  }

  const checked = await sql<{ ok: number }>(
    `select 1 as ok from event_checkins
     where event_id = $1 and name_key = $2
     limit 1`,
    [event.id, expectedKey],
  );
  if (!checked.length) {
    return { error: "這位還沒完成現場報到，請先向主辦報到" };
  }

  return {
    ok: true,
    event,
    name: clean(hit.display_name || typed, 40),
    nameKey: expectedKey,
  };
}

import { randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export type MatchEvent = {
  id: number;
  title: string;
  eventDate: string;
  status: "open" | "closed";
  createdAt: string;
  closedAt: string | null;
  /** 僅主辦讀取開啟中場次時會帶出；列表／關閉場次不回傳。 */
  bindCode?: string | null;
};

function clean(text: unknown, max = 80): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** 2027-01-06 場次使用全場共用綁定碼；碼本身只存在資料庫。其他場次仍用每人專屬英數碼。 */
export const JAN6_SHARED_EVENT_DATE = "2027-01-06";

export function usesSharedEventBindCode(eventDate: unknown): boolean {
  return String(eventDate ?? "").slice(0, 10) === JAN6_SHARED_EVENT_DATE;
}

/** 現場綁定碼：大寫去混淆字元，方便口頭唸給現場。其他場次的專屬碼仍走這條。 */
export function normalizeBindCode(raw: unknown): string {
  return String(raw ?? "")
    .replace(/\s+/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

/**
 * 場次共用碼正規化：含中文時只去掉空白，避免中文共用碼被清成空字串。
 * 純英數碼仍走既有規則，不影響其他場次的專屬碼。
 */
export function normalizeEventBindCode(raw: unknown): string {
  const compact = String(raw ?? "")
    .replace(/\s+/g, "")
    .trim();
  if (!compact) return "";
  if (/[\u3400-\u9FFF]/.test(compact)) return compact.slice(0, 16);
  return normalizeBindCode(compact);
}

export function newBindCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let out = "";
  for (const byte of bytes) {
    out += alphabet[byte % alphabet.length];
  }
  return out;
}

export function bindCodesMatch(expected: string, provided: string): boolean {
  const a = Buffer.from(normalizeBindCode(expected), "utf8");
  const b = Buffer.from(normalizeBindCode(provided), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function eventBindCodesMatch(expected: string, provided: string): boolean {
  const a = Buffer.from(normalizeEventBindCode(expected), "utf8");
  const b = Buffer.from(normalizeEventBindCode(provided), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function mapEvent(
  row: {
    id: number;
    title: string;
    event_date: string;
    status: "open" | "closed";
    created_at: string;
    closed_at: string | null;
    bind_code?: string | null;
  },
  opts?: { includeBindCode?: boolean },
): MatchEvent {
  const event: MatchEvent = {
    id: Number(row.id),
    title: row.title,
    eventDate: String(row.event_date).slice(0, 10),
    status: row.status === "closed" ? "closed" : "open",
    createdAt: row.created_at,
    closedAt: row.closed_at,
  };
  if (opts?.includeBindCode) {
    event.bindCode = normalizeEventBindCode(row.bind_code) || null;
  }
  return event;
}

function titleForDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return clean(isoDate, 40) || "現場場次";
  return `${Number(match[2])}月${Number(match[3])}日場次`;
}

function parseEventDate(raw: unknown): string | { error: string } {
  const text = clean(raw, 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return { error: "場次日期格式請用 YYYY-MM-DD" };
  }
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { error: "場次日期不正確" };
  }
  return text;
}

export async function listMatchEvents(limit = 20): Promise<MatchEvent[]> {
  const rows = await sql<{
    id: number;
    title: string;
    event_date: string;
    status: "open" | "closed";
    created_at: string;
    closed_at: string | null;
  }>(
    `select id, title, event_date::text as event_date, status, created_at, closed_at
     from match_events
     order by event_date desc, id desc
     limit $1`,
    [Math.max(1, Math.min(100, limit | 0 || 20))],
  );
  return rows.map((row) => mapEvent(row));
}

export async function getOpenMatchEvent(opts?: {
  includeBindCode?: boolean;
}): Promise<MatchEvent | null> {
  const rows = await sql<{
    id: number;
    title: string;
    event_date: string;
    status: "open" | "closed";
    created_at: string;
    closed_at: string | null;
    bind_code: string | null;
  }>(
    `select id, title, event_date::text as event_date, status, created_at, closed_at, bind_code
     from match_events
     where status = 'open'
     order by event_date desc, id desc
     limit 1`,
  );
  return rows[0] ? mapEvent(rows[0], opts) : null;
}

/** 2027-01-06 再開場時，沿用資料庫裡這個日期最近一筆已寫入的共用碼。 */
async function sharedBindCodeFromDatabase(eventDate: string): Promise<string | null> {
  const rows = await sql<{ bind_code: string | null }>(
    `select bind_code
     from match_events
     where event_date = $1::date
       and bind_code is not null
       and btrim(bind_code) <> ''
     order by id desc
     limit 1`,
    [eventDate],
  );
  return normalizeEventBindCode(rows[0]?.bind_code) || null;
}

/** 主辦再開一場：關掉目前開啟的場次，再開指定日期。共用碼場次讀資料庫，其他場次產生新的場次碼。 */
export async function openMatchEvent(input: {
  eventDate?: string;
  title?: string;
}): Promise<{ ok: true; event: MatchEvent; closedIds: number[] } | { error: string }> {
  const eventDate = parseEventDate(input.eventDate);
  if (typeof eventDate !== "string") return eventDate;
  const title = clean(input.title, 80) || titleForDate(eventDate);
  const bindCode = usesSharedEventBindCode(eventDate)
    ? await sharedBindCodeFromDatabase(eventDate)
    : newBindCode();

  const closed = await sql<{ id: number }>(
    `update match_events
     set status = 'closed', closed_at = coalesce(closed_at, now())
     where status = 'open'
     returning id`,
  );

  try {
    const rows = await sql<{
      id: number;
      title: string;
      event_date: string;
      status: "open" | "closed";
      created_at: string;
      closed_at: string | null;
      bind_code: string | null;
    }>(
      `insert into match_events (title, event_date, status, bind_code)
       values ($1, $2::date, 'open', $3)
       returning id, title, event_date::text as event_date, status, created_at, closed_at, bind_code`,
      [title, eventDate, bindCode],
    );
    const event = rows[0] ? mapEvent(rows[0], { includeBindCode: true }) : null;
    if (!event) return { error: "無法開啟場次" };
    return { ok: true, event, closedIds: closed.map((row) => Number(row.id)) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/match_events_one_open_uidx|unique/i.test(message)) {
      return { error: "已有開啟中的場次，請稍後再試" };
    }
    throw error;
  }
}

/** 主辦產生／更換目前開啟場次的現場綁定碼。 */
export async function rotateOpenEventBindCode(): Promise<
  { ok: true; event: MatchEvent } | { error: string }
> {
  const open = await getOpenMatchEvent();
  if (!open) return { error: "目前沒有開啟的場次" };
  const bindCode = newBindCode();
  const rows = await sql<{
    id: number;
    title: string;
    event_date: string;
    status: "open" | "closed";
    created_at: string;
    closed_at: string | null;
    bind_code: string | null;
  }>(
    `update match_events
     set bind_code = $2
     where id = $1 and status = 'open'
     returning id, title, event_date::text as event_date, status, created_at, closed_at, bind_code`,
    [open.id, bindCode],
  );
  const event = rows[0] ? mapEvent(rows[0], { includeBindCode: true }) : null;
  if (!event?.bindCode) return { error: "無法產生綁定碼" };
  return { ok: true, event };
}

export async function ensureDefaultOpenEvent(): Promise<MatchEvent> {
  const open = await getOpenMatchEvent();
  if (open) return open;
  const created = await openMatchEvent({
    eventDate: "2027-01-06",
    title: "1月6日場次",
  });
  if ("error" in created) throw new Error(created.error);
  return created.event;
}

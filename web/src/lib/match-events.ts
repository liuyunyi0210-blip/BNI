import { sql } from "./db";

export type MatchEvent = {
  id: number;
  title: string;
  eventDate: string;
  status: "open" | "closed";
  createdAt: string;
  closedAt: string | null;
};

function clean(text: unknown, max = 80): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function mapEvent(row: {
  id: number;
  title: string;
  event_date: string;
  status: "open" | "closed";
  created_at: string;
  closed_at: string | null;
}): MatchEvent {
  return {
    id: Number(row.id),
    title: row.title,
    eventDate: String(row.event_date).slice(0, 10),
    status: row.status === "closed" ? "closed" : "open",
    createdAt: row.created_at,
    closedAt: row.closed_at,
  };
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
  return rows.map(mapEvent);
}

export async function getOpenMatchEvent(): Promise<MatchEvent | null> {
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
     where status = 'open'
     order by event_date desc, id desc
     limit 1`,
  );
  return rows[0] ? mapEvent(rows[0]) : null;
}

/** 主辦再開一場：關掉目前開啟的場次，再開指定日期。 */
export async function openMatchEvent(input: {
  eventDate?: string;
  title?: string;
}): Promise<{ ok: true; event: MatchEvent; closedIds: number[] } | { error: string }> {
  const eventDate = parseEventDate(input.eventDate);
  if (typeof eventDate !== "string") return eventDate;
  const title = clean(input.title, 80) || titleForDate(eventDate);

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
    }>(
      `insert into match_events (title, event_date, status)
       values ($1, $2::date, 'open')
       returning id, title, event_date::text as event_date, status, created_at, closed_at`,
      [title, eventDate],
    );
    const event = rows[0] ? mapEvent(rows[0]) : null;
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

export async function ensureDefaultOpenEvent(): Promise<MatchEvent> {
  const open = await getOpenMatchEvent();
  if (open) return open;
  const created = await openMatchEvent({
    eventDate: "2026-12-13",
    title: "12月13日場次",
  });
  if ("error" in created) throw new Error(created.error);
  return created.event;
}

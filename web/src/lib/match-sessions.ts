import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { ensureDefaultOpenEvent, getOpenMatchEvent, usesSharedEventBindCode } from "./match-events";
import { verifyPersonBindCode } from "./person-bind-codes";
import { verifySharedEventBindCode } from "./shared-bind-code";

export const MATCH_MODES = ["resource", "chain", "clients"] as const;
export type MatchMode = (typeof MATCH_MODES)[number];

export type MatchFeedbackKind = "network" | "business" | "meet121";

export type MatchFeedbackEdge = {
  round: number;
  giver: string;
  receiver: string;
  kind: MatchFeedbackKind;
  qty: number;
  reporter?: string;
};

export type MatchFeedbackEntry = {
  round: number;
  mate: string;
  giveNetwork?: boolean | number;
  recvNetwork?: boolean | number;
  giveBusiness?: boolean | number;
  recvBusiness?: boolean | number;
  /** 我想跟對方約 121 的程度 0–5。 */
  meet121?: boolean | number;
};

/** 引薦數量：相容舊的 true/false，預設與上限為 0～99。 */
export function normalizeReferralQty(value: unknown): number {
  if (value === true || value === "1") return 1;
  if (value === false || value === "" || value == null) return 0;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(99, n);
}

/** 約 121 程度分：0～5。 */
export function normalizeMeet121Degree(value: unknown): number {
  if (value === true || value === "1") return 1;
  if (value === false || value === "" || value == null) return 0;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(5, n);
}

export function normalizeFeedbackKind(value: unknown): MatchFeedbackKind {
  const text = String(value || "").trim();
  if (text === "business") return "business";
  if (text === "meet121") return "meet121";
  return "network";
}

function clean(text: unknown, max = 40): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function safeEqualText(expected: string, provided: string): boolean {
  const a = Buffer.from(String(expected || ""), "utf8");
  const b = Buffer.from(String(provided || ""), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function normalizeMode(value: unknown): MatchMode {
  const text = clean(value, 20);
  if (text === "chain" || text === "clients" || text === "resource") return text;
  return "resource";
}

export function normalizeModes(raw: unknown, rounds: number): MatchMode[] {
  const count = Math.max(1, Math.min(8, rounds | 0 || 1));
  const list = Array.isArray(raw) ? raw.map(normalizeMode) : [];
  const defaults: MatchMode[] = ["resource", "chain", "clients"];
  const out: MatchMode[] = [];
  for (let i = 0; i < count; i += 1) {
    out.push(list[i] || defaults[i % defaults.length]);
  }
  return out;
}

function edgesFromEntries(reporter: string, entries: MatchFeedbackEntry[]): MatchFeedbackEdge[] {
  const who = clean(reporter, 20);
  const edges: MatchFeedbackEdge[] = [];
  for (const entry of entries || []) {
    const mate = clean(entry.mate, 20);
    const round = Number(entry.round);
    if (!who || !mate || who === mate || !Number.isInteger(round) || round < 1 || round > 8) continue;
    const giveNetwork = normalizeReferralQty(entry.giveNetwork);
    const recvNetwork = normalizeReferralQty(entry.recvNetwork);
    const giveBusiness = normalizeReferralQty(entry.giveBusiness);
    const recvBusiness = normalizeReferralQty(entry.recvBusiness);
    const meet121 = normalizeMeet121Degree(entry.meet121);
    if (giveNetwork) {
      edges.push({ round, giver: who, receiver: mate, kind: "network", qty: giveNetwork, reporter: who });
    }
    if (recvNetwork) {
      edges.push({ round, giver: mate, receiver: who, kind: "network", qty: recvNetwork, reporter: who });
    }
    if (giveBusiness) {
      edges.push({ round, giver: who, receiver: mate, kind: "business", qty: giveBusiness, reporter: who });
    }
    if (recvBusiness) {
      edges.push({ round, giver: mate, receiver: who, kind: "business", qty: recvBusiness, reporter: who });
    }
    if (meet121) {
      edges.push({ round, giver: who, receiver: mate, kind: "meet121", qty: meet121, reporter: who });
    }
  }
  return edges;
}

function parseJsonRecord(raw: unknown): Record<string, string> {
  if (!raw) return {};
  const value = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, token] of Object.entries(value as Record<string, unknown>)) {
    const name = clean(key, 20);
    const text = clean(token, 64);
    if (name && text) out[name] = text;
  }
  return out;
}

function parseJsonValue(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export type GroupMate = {
  name: string;
  industry: string;
  company: string;
  chain: string;
  chapter: string;
};

export type GroupRound = {
  group: number;
  why: string;
  leader: string;
  mates: GroupMate[];
};

export type GroupCard = {
  name: string;
  rounds: GroupRound[];
};

function sanitizeMate(raw: unknown): GroupMate | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const name = clean(row.name, 40);
  if (!name) return null;
  return {
    name,
    industry: clean(row.industry, 40),
    company: clean(row.company, 40),
    chain: clean(row.chain, 80),
    chapter: clean(row.chapter, 20),
  };
}

function sanitizeRound(raw: unknown): GroupRound | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const group = Number(row.group);
  // group 0 = 本輪未編入（後補／遲到，保留第 1 輪座位時用）
  if (!Number.isInteger(group) || group < 0 || group > 40) return null;
  const mates = Array.isArray(row.mates)
    ? row.mates
        .map(sanitizeMate)
        .filter((mate): mate is GroupMate => Boolean(mate))
        .slice(0, 8)
    : [];
  return {
    group,
    why: clean(row.why, 80),
    leader: clean(row.leader, 40),
    mates,
  };
}

/** 主持送來的個人組別。陣列或 { id: card } 都收，姓名對到出席名單才留。 */
export function sanitizeGroupCards(raw: unknown, roster?: string[]): GroupCard[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Object.values(raw as Record<string, unknown>)
      : [];
  const allowed = roster ? new Set(roster.map((name) => clean(name, 20)).filter(Boolean)) : null;
  const cards: GroupCard[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const name = clean(row.name, 40);
    const key = clean(name, 20);
    if (!key || seen.has(key)) continue;
    if (allowed && !allowed.has(key)) continue;
    const rounds = Array.isArray(row.rounds)
      ? row.rounds
          .map(sanitizeRound)
          .filter((round): round is GroupRound => Boolean(round))
          .slice(0, 8)
      : [];
    if (!rounds.length) continue;
    seen.add(key);
    cards.push({ name, rounds });
  }
  return cards.slice(0, 200);
}

function parsePlan(raw: unknown): Record<string, unknown> {
  const value = parseJsonValue(raw);
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function parseRoster(raw: unknown): string[] {
  const value = parseJsonValue(raw);
  if (!Array.isArray(value)) return [];
  return value.map((name) => clean(name, 20)).filter(Boolean);
}

function storedPlan(raw: unknown, cards: GroupCard[], rounds: number, modes: MatchMode[]) {
  const plan = parsePlan(raw);
  const sizes = Array.isArray(plan.sizes)
    ? plan.sizes.slice(0, 40).map((size) => Math.max(0, Math.min(40, Number(size) || 0)))
    : [];
  const roundGroups = Array.isArray(plan.roundGroups)
    ? plan.roundGroups.slice(0, 8).map((groups) =>
        Array.isArray(groups)
          ? groups.slice(0, 40).map((ids) =>
              Array.isArray(ids)
                ? ids.map((id) => clean(id, 40)).filter(Boolean).slice(0, 12)
                : [],
            )
          : [],
      )
    : [];
  const leaders = Array.isArray(plan.leaders)
    ? plan.leaders.slice(0, 8).map((row) =>
        Array.isArray(row) ? row.map((id) => clean(id, 40)).slice(0, 40) : [],
      )
    : [];
  return {
    roundCount: Math.max(0, Math.min(8, Number(plan.roundCount) || rounds)),
    sizes,
    modes,
    at: Number(plan.at) || Date.now(),
    cards,
    ...(roundGroups.length ? { roundGroups } : {}),
    ...(leaders.length ? { leaders } : {}),
    preservedFirstRound: Boolean(plan.preservedFirstRound),
    lateJoiners: Array.isArray(plan.lateJoiners)
      ? plan.lateJoiners.map((id) => clean(id, 40)).filter(Boolean).slice(0, 200)
      : [],
  };
}

function deviceHash(key: string): string {
  return createHash("sha256").update(key).digest("base64url");
}

export async function createMatchSession(input: {
  title?: string;
  groupSize: number;
  rounds: number;
  modes: unknown;
  plan: unknown;
  roster: unknown;
  devices?: unknown;
}): Promise<{ id: string; eventId: number; eventTitle: string }> {
  const id = randomBytes(18).toString("base64url");
  const groupSize = Math.max(2, Math.min(8, Number(input.groupSize) || 4));
  const rounds = Math.max(1, Math.min(8, Number(input.rounds) || 3));
  const modes = normalizeModes(input.modes, rounds);
  const roster = Array.isArray(input.roster)
    ? Array.from(
        new Set(input.roster.map((name) => clean(name, 20)).filter(Boolean)),
      )
    : [];
  // 不接受客戶端送上的 deviceKey：資料碼／QR 不再夾帶本機金鑰，
  // 組別與引薦同步改走會員登錄 editToken（getGroupForDevice／replaceReporterFeedbackForDevice）。
  const tokens: Record<string, string> = {};
  const claims: Record<string, string> = {};
  for (const name of roster) {
    tokens[name] = randomBytes(18).toString("base64url");
  }
  const event = await ensureDefaultOpenEvent();
  const title = clean(input.title, 80) || event.title;
  const planRecord = input.plan && typeof input.plan === "object" ? (input.plan as Record<string, unknown>) : {};
  const cards = sanitizeGroupCards(planRecord.cards, roster);
  await sql(
    `insert into match_sessions
      (id, title, group_size, rounds, modes_json, plan_json, roster_json, tokens_json, claims_json, event_id)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10)`,
    [
      id,
      title,
      groupSize,
      rounds,
      JSON.stringify(modes),
      JSON.stringify(storedPlan(input.plan, cards, rounds, modes)),
      JSON.stringify(roster),
      JSON.stringify(tokens),
      JSON.stringify(claims),
      event.id,
    ],
  );
  // 不回傳任何憑證。結果連結不能兌換同步憑證；只有會員自己手機上的登錄鑰匙可以。
  return { id, eventId: event.id, eventTitle: event.title };
}

/** 場次摘要（主辦用）：不含 tokens／claims。 */
export async function getMatchSession(id: string) {
  const sid = clean(id, 64);
  if (!sid) return null;
  const rows = await sql<{
    id: string;
    title: string;
    group_size: number;
    rounds: number;
    modes_json: MatchMode[] | string;
    roster_json: string[] | string;
    created_at: string;
  }>(
    `select id, title, group_size, rounds, modes_json, roster_json, created_at
     from match_sessions where id = $1 limit 1`,
    [sid],
  );
  const row = rows[0];
  if (!row) return null;
  const modes =
    typeof row.modes_json === "string" ? (JSON.parse(row.modes_json) as MatchMode[]) : row.modes_json;
  const roster =
    typeof row.roster_json === "string" ? (JSON.parse(row.roster_json) as string[]) : row.roster_json;
  return {
    id: row.id,
    title: row.title,
    groupSize: row.group_size,
    rounds: row.rounds,
    modes: normalizeModes(modes, row.rounds),
    roster: Array.isArray(roster) ? roster.map((name) => clean(name, 20)).filter(Boolean) : [],
    createdAt: row.created_at,
  };
}

async function loadSessionTokens(sessionId: string): Promise<Record<string, string> | null> {
  const sid = clean(sessionId, 64);
  if (!sid) return null;
  const rows = await sql<{ tokens_json: unknown }>(
    `select tokens_json from match_sessions where id = $1 limit 1`,
    [sid],
  );
  if (!rows[0]) return null;
  return parseJsonRecord(rows[0].tokens_json);
}

/**
 * 用會員自己手機上的登錄鑰匙兌換長期 sync token。
 * 結果連結裡沒有這把鑰匙。成功後立刻作廢，同一把鑰匙不能再換第二次。
 */
export async function redeemMemberDevice(
  sessionId: string,
  reporter: string,
  deviceKey: string,
): Promise<{ ok: true; name: string; token: string } | { error: string }> {
  const session = await getMatchSession(sessionId);
  if (!session) return { error: "找不到這場媒合" };
  const who = clean(reporter, 20);
  const provided = clean(deviceKey, 80);
  if (!who) return { error: "請填姓名" };
  if (!provided) return { error: "請用登錄過資料的那支手機打開" };
  if (!session.roster.includes(who)) return { error: "這個人不在本場名單" };

  const rows = await sql<{ token: string | null }>(
    `update match_sessions
     set claims_json = claims_json - $2::text
     where id = $1
       and coalesce(claims_json->>$2, '') = $3
     returning tokens_json->>$2 as token`,
    [session.id, who, deviceHash(provided)],
  );
  const token = clean(rows[0]?.token, 64);
  if (!token) {
    return { error: "請用登錄過資料的那支手機打開。若已經同步過，請主持重新媒合後再試。" };
  }
  return { ok: true, name: who, token };
}

export async function verifyMemberToken(
  sessionId: string,
  reporter: string,
  token: string,
): Promise<{ ok: true; name: string } | { error: string }> {
  const session = await getMatchSession(sessionId);
  if (!session) return { error: "找不到這場媒合" };
  const who = clean(reporter, 20);
  const provided = clean(token, 64);
  if (!who) return { error: "請填姓名" };
  if (!provided) return { error: "缺少個人同步憑證" };
  if (!session.roster.includes(who)) return { error: "這個人不在本場名單" };
  const tokens = await loadSessionTokens(session.id);
  if (!tokens) return { error: "找不到這場媒合" };
  const expected = tokens[who] || "";
  if (!safeEqualText(expected, provided)) return { error: "同步憑證無效" };
  return { ok: true, name: who };
}

function csvEscape(value: string): string {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** 主辦匯出引薦明細（UTF-8 BOM，方便 Excel 開啟）。 */
export function referralFeedbackToCsv(edges: MatchFeedbackEdge[], opts?: { round?: number }): string {
  const headers = ["輪次", "提供者", "對象", "類型", "數量", "回報者"];
  const roundFilter = opts?.round;
  const lines = [headers.join(",")];
  for (const edge of edges) {
    if (roundFilter != null && Number(edge.round) !== roundFilter) continue;
    const kind =
      edge.kind === "business" ? "成交引薦" : edge.kind === "meet121" ? "約121程度" : "人脈引薦";
    const reporter =
      clean(edge.reporter, 20) === "__host__" ? "主持補登" : clean(edge.reporter, 20) || "";
    const qty =
      edge.kind === "meet121"
        ? Math.max(1, normalizeMeet121Degree(edge.qty) || 1)
        : Math.max(1, normalizeReferralQty(edge.qty) || 1);
    lines.push(
      [String(edge.round), edge.giver, edge.receiver, kind, String(qty), reporter]
        .map((cell) => csvEscape(cell))
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\n")}\n`;
}

export async function listMatchFeedback(sessionId: string) {
  const sid = clean(sessionId, 64);
  if (!sid) return { edges: [] as MatchFeedbackEdge[], reporters: [] as string[] };
  const rows = await sql<{
    round: number;
    giver: string;
    receiver: string;
    kind: string;
    reporter: string;
    qty: number;
  }>(
    `select round, giver, receiver, kind, reporter, qty
     from match_feedback
     where session_id = $1
     order by created_at asc, id asc`,
    [sid],
  );
  const reporters = Array.from(
    new Set(rows.map((row) => clean(row.reporter, 20)).filter((name) => name && name !== "__host__")),
  );
  return {
    edges: rows.map((row) => {
      const kind = normalizeFeedbackKind(row.kind);
      const qty =
        kind === "meet121"
          ? Math.max(1, normalizeMeet121Degree(row.qty) || 1)
          : Math.max(1, normalizeReferralQty(row.qty) || 1);
      return {
        round: row.round,
        giver: row.giver,
        receiver: row.receiver,
        kind,
        qty,
        reporter: row.reporter,
      };
    }),
    reporters,
  };
}

async function writeReporterEdges(sessionId: string, who: string, entries: MatchFeedbackEntry[]) {
  const edges = edgesFromEntries(who, entries);
  await sql(`delete from match_feedback where session_id = $1 and reporter = $2`, [sessionId, who]);
  for (const edge of edges) {
    await sql(
      `insert into match_feedback (session_id, reporter, round, giver, receiver, kind, qty)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (session_id, reporter, round, giver, receiver, kind)
       do update set qty = excluded.qty`,
      [sessionId, who, edge.round, edge.giver, edge.receiver, edge.kind, edge.qty],
    );
  }
  // 會員同步只回傳本人資料，避免單一憑證洩漏全場引薦統計。
  return {
    reporter: who,
    edges: edges.map((edge) => ({
      round: edge.round,
      giver: edge.giver,
      receiver: edge.receiver,
      kind: edge.kind,
      qty: edge.qty,
      reporter: who,
    })),
    saved: edges.reduce((sum, edge) => sum + edge.qty, 0),
  };
}

export async function replaceReporterFeedback(
  sessionId: string,
  reporter: string,
  token: string,
  entries: MatchFeedbackEntry[],
) {
  const verified = await verifyMemberToken(sessionId, reporter, token);
  if ("error" in verified) return verified;
  return writeReporterEdges(sessionId, verified.name, entries);
}

/** 登錄媒合資料時寫進這支手機的 edit token。核准或仍待審都算這支手機。 */
async function nameForDeviceToken(
  deviceToken: string,
): Promise<{ name: string; full: string } | { error: string }> {
  const token = clean(deviceToken, 80);
  if (token.length < 16) return { error: "這支手機還沒有登錄憑證" };
  const rows = await sql<{ name: string }>(
    `select name from member_submissions
     where edit_token = $1 and status in ('pending', 'approved')
     order by created_at desc
     limit 1`,
    [token],
  );
  const full = clean(rows[0]?.name, 40);
  const name = clean(full, 20);
  if (!name) return { error: "這支手機還沒有登錄憑證" };
  return { name, full };
}

function shortNameEquals(a: string, b: string): boolean {
  return clean(a, 20).toLowerCase() === clean(b, 20).toLowerCase();
}

/**
 * 現場綁定：2027-01-06 須先報到，再用姓名＋全場共用碼；其他場次仍用姓名＋報到後的專屬綁定碼。
 * 會輪換既有申請的憑證，讓換機／現場手機也能回填人脈。
 */
export async function bindDeviceByRosterName(
  rawName: string,
  rawBindCode: string,
): Promise<{ ok: true; editToken: string; name: string } | { error: string }> {
  const open = await getOpenMatchEvent();
  const verified = usesSharedEventBindCode(open?.eventDate)
    ? await verifySharedEventBindCode(rawName, rawBindCode)
    : await verifyPersonBindCode(rawName, rawBindCode);
  if ("error" in verified) return verified;

  const rosterName = clean(verified.name, 20);
  const submissions = await sql<{ id: number; name: string }>(
    `select id, name from member_submissions
     where status in ('pending', 'approved')
     order by created_at desc
     limit 500`,
  );
  const existing = submissions.find((row) => shortNameEquals(row.name, rosterName));
  const editToken = randomBytes(24).toString("hex");

  if (existing) {
    await sql(`update member_submissions set edit_token = $2 where id = $1`, [
      existing.id,
      editToken,
    ]);
    return { ok: true, editToken, name: clean(existing.name, 40) };
  }

  const pendingCount = await sql<{ count: string }>(
    `select count(*)::text as count from member_submissions where status = 'pending'`,
  );
  if (Number(pendingCount[0]?.count || 0) >= 50) {
    return { error: "待審申請過多，請稍後再試或洽主辦" };
  }

  const memberRows = await sql<{
    name: string;
    chapter: string;
    role: string;
    company: string;
    industry: string;
    chain: string;
    have: string;
    want: string;
  }>(
    `select name, chapter, role, company, industry, chain, have, want
     from members
     where active = true
     order by registered desc, updated_at desc
     limit 500`,
  );
  const member = memberRows.find((row) => shortNameEquals(row.name, rosterName));
  const fullName = clean(member?.name || verified.name, 40);
  const rows = await sql<{ name: string }>(
    `insert into member_submissions
      (name, chapter, role, company, industry, chain, have, want, status, edit_token)
     values ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9)
     returning name`,
    [
      fullName,
      clean(member?.chapter, 40),
      clean(member?.role, 40),
      clean(member?.company, 80),
      clean(member?.industry, 80),
      clean(member?.chain, 80),
      clean(member?.have, 200),
      clean(member?.want, 200),
      editToken,
    ],
  );
  return { ok: true, editToken, name: clean(rows[0]?.name || fullName, 40) };
}

/**
 * 目前開啟場次裡，最新一場媒合對應這支手機的組別。
 * 人不在這一場時回 waiting，不把舊場或已關閉場次的組別再送出來。
 */
export async function getGroupForDevice(deviceToken: string): Promise<
  | { waiting: true; name: string; eventTitle: string; eventDate: string }
  | {
      waiting: false;
      name: string;
      sessionId: string;
      rounds: GroupRound[];
      eventTitle: string;
      eventDate: string;
    }
  | { error: string }
> {
  const who = await nameForDeviceToken(deviceToken);
  if ("error" in who) return who;
  const event = (await getOpenMatchEvent()) || (await ensureDefaultOpenEvent());
  const rows = await sql<{ id: string; roster_json: unknown; plan_json: unknown }>(
    `select id, roster_json, plan_json
     from match_sessions
     where event_id = $1
     order by created_at desc
     limit 1`,
    [event.id],
  );
  const session = rows[0];
  if (!session) {
    return { waiting: true, name: who.full, eventTitle: event.title, eventDate: event.eventDate };
  }
  const roster = parseRoster(session.roster_json);
  if (!roster.includes(who.name)) {
    return { waiting: true, name: who.full, eventTitle: event.title, eventDate: event.eventDate };
  }
  const card = sanitizeGroupCards(parsePlan(session.plan_json).cards, roster).find(
    (item) => clean(item.name, 20) === who.name,
  );
  if (!card) {
    return { waiting: true, name: who.full, eventTitle: event.title, eventDate: event.eventDate };
  }
  return {
    waiting: false,
    name: card.name,
    sessionId: clean(session.id, 64),
    rounds: card.rounds,
    eventTitle: event.title,
    eventDate: event.eventDate,
  };
}

/** 用手機上的登錄憑證同步引薦，不必掃結果碼。 */
export async function replaceReporterFeedbackForDevice(
  sessionId: string,
  deviceToken: string,
  claimedName: string,
  entries: MatchFeedbackEntry[],
) {
  const who = await nameForDeviceToken(deviceToken);
  if ("error" in who) return who;
  const claimed = clean(claimedName, 20);
  if (claimed && claimed !== who.name) return { error: "這支手機的登錄姓名和組別不一致" };
  const session = await getMatchSession(sessionId);
  if (!session) return { error: "找不到這場媒合" };
  if (!session.roster.includes(who.name)) return { error: "這個人不在本場名單" };
  return writeReporterEdges(session.id, who.name, entries);
}

/**
 * 主持改組長／手動調組後，把最新組別寫回場次。
 * 可附帶 rosterAdd：把「已報到、剛手動寫入組別」的人追加進場次名單（只增不減），
 * 否則 sanitize 會丟掉不在原名單上的卡片。
 */
export async function updateSessionCards(
  sessionId: string,
  cards: unknown,
  rosterAdd?: unknown,
) {
  const session = await getMatchSession(sessionId);
  if (!session) return { error: "找不到這場媒合" as const };

  const addNames = Array.isArray(rosterAdd)
    ? rosterAdd.map((name) => clean(name, 20)).filter(Boolean)
    : [];
  const nextRoster = Array.from(new Set([...session.roster, ...addNames]));
  const filtered = sanitizeGroupCards(cards, nextRoster);
  if (!filtered.length) return { error: "沒有可更新的組別" as const };

  const rows = await sql<{ plan_json: unknown }>(
    `select plan_json from match_sessions where id = $1 limit 1`,
    [session.id],
  );
  const plan = parsePlan(rows[0]?.plan_json);
  plan.cards = filtered;

  if (nextRoster.length !== session.roster.length) {
    await sql(
      `update match_sessions set plan_json = $2::jsonb, roster_json = $3::jsonb where id = $1`,
      [session.id, JSON.stringify(plan), JSON.stringify(nextRoster)],
    );
  } else {
    await sql(`update match_sessions set plan_json = $2::jsonb where id = $1`, [
      session.id,
      JSON.stringify(plan),
    ]);
  }
  return {
    ok: true as const,
    cards: filtered.length,
    roster: nextRoster.length,
    rosterAdded: Math.max(0, nextRoster.length - session.roster.length),
  };
}

export async function addHostFeedbackEdges(sessionId: string, edges: MatchFeedbackEdge[]) {
  const session = await getMatchSession(sessionId);
  if (!session) return { error: "找不到這場媒合" as const };
  const roster = new Set(session.roster);
  let added = 0;
  for (const edge of edges) {
    const giver = clean(edge.giver, 20);
    const receiver = clean(edge.receiver, 20);
    const round = Number(edge.round);
    const kind = normalizeFeedbackKind(edge.kind);
    const qty =
      kind === "meet121"
        ? Math.max(1, normalizeMeet121Degree(edge.qty) || 1)
        : Math.max(1, normalizeReferralQty(edge.qty) || 1);
    if (!giver || !receiver || giver === receiver) continue;
    if (!Number.isInteger(round) || round < 1 || round > 8) continue;
    if (roster.size && (!roster.has(giver) || !roster.has(receiver))) continue;
    const qtyCap = kind === "meet121" ? 5 : 99;
    const before = await sql<{ id: number; qty: number }>(
      `select id, qty from match_feedback
       where session_id = $1 and reporter = '__host__' and round = $2 and giver = $3 and receiver = $4 and kind = $5
       limit 1`,
      [session.id, round, giver, receiver, kind],
    );
    if (before.length) {
      const nextQty = Math.min(qtyCap, Math.max(1, Number(before[0].qty) || 1) + qty);
      await sql(`update match_feedback set qty = $2 where id = $1`, [before[0].id, nextQty]);
      added += qty;
      continue;
    }
    await sql(
      `insert into match_feedback (session_id, reporter, round, giver, receiver, kind, qty)
       values ($1, '__host__', $2, $3, $4, $5, $6)
       on conflict (session_id, reporter, round, giver, receiver, kind)
       do update set qty = least($7::int, match_feedback.qty + excluded.qty)`,
      [session.id, round, giver, receiver, kind, qty, qtyCap],
    );
    added += qty;
  }
  const listed = await listMatchFeedback(session.id);
  return { ...listed, added };
}

export async function clearMatchFeedback(sessionId: string) {
  const session = await getMatchSession(sessionId);
  if (!session) return { error: "找不到這場媒合" as const };
  await sql(`delete from match_feedback where session_id = $1`, [session.id]);
  return { edges: [] as MatchFeedbackEdge[], reporters: [] as string[] };
}

/**
 * 主辦清除目前開啟場次的全部媒合結果（含引薦回饋）。
 * 前台手機下一輪詢詢會回到等待媒合，不必再開新場次。
 */
export async function clearOpenEventMatchResults(): Promise<
  | { ok: true; eventId: number; eventTitle: string; deletedSessions: number }
  | { error: string }
> {
  const event = await getOpenMatchEvent();
  if (!event) return { error: "目前沒有開啟的場次" };

  const deleted = await sql<{ id: string }>(
    `delete from match_sessions where event_id = $1 returning id`,
    [event.id],
  );
  return {
    ok: true,
    eventId: event.id,
    eventTitle: event.title,
    deletedSessions: deleted.length,
  };
}

/** 主辦帶回目前開啟場次最新一場媒合（含組別卡片；不含 tokens）。 */
export async function getLatestOpenMatchSessionForHost(): Promise<
  | {
      ok: true;
      eventId: number;
      eventTitle: string;
      eventDate: string;
      session: {
        id: string;
        title: string;
        groupSize: number;
        rounds: number;
        modes: MatchMode[];
        roster: string[];
        createdAt: string;
        plan: {
          roundCount: number;
          sizes: number[];
          modes: MatchMode[];
          at: number;
          cards: GroupCard[];
          roundGroups: string[][][];
          leaders: string[][];
          preservedFirstRound: boolean;
          lateJoiners: string[];
        };
      };
    }
  | { ok: false; error: string; eventTitle?: string }
> {
  const event = await getOpenMatchEvent();
  if (!event) return { ok: false, error: "目前沒有開啟的場次" };

  const rows = await sql<{
    id: string;
    title: string;
    group_size: number;
    rounds: number;
    modes_json: MatchMode[] | string;
    roster_json: unknown;
    plan_json: unknown;
    created_at: string;
  }>(
    `select id, title, group_size, rounds, modes_json, roster_json, plan_json, created_at
     from match_sessions
     where event_id = $1
     order by created_at desc
     limit 1`,
    [event.id],
  );
  const row = rows[0];
  if (!row) {
    return { ok: false, error: "目前場次還沒有媒合結果", eventTitle: event.title };
  }

  const modesRaw =
    typeof row.modes_json === "string" ? (JSON.parse(row.modes_json) as MatchMode[]) : row.modes_json;
  const modes = normalizeModes(modesRaw, row.rounds);
  const roster = parseRoster(row.roster_json);
  const plan = parsePlan(row.plan_json);
  const cards = sanitizeGroupCards(plan.cards, roster);
  if (!cards.length) {
    return { ok: false, error: "目前場次的媒合結果不完整", eventTitle: event.title };
  }

  const sizes = Array.isArray(plan.sizes)
    ? plan.sizes.slice(0, 40).map((size) => Math.max(0, Math.min(40, Number(size) || 0)))
    : [];
  const roundGroups = Array.isArray(plan.roundGroups)
    ? (plan.roundGroups as unknown[]).slice(0, 8).map((groups) =>
        Array.isArray(groups)
          ? groups.slice(0, 40).map((ids) =>
              Array.isArray(ids)
                ? ids.map((id) => clean(id, 40)).filter(Boolean).slice(0, 12)
                : [],
            )
          : [],
      )
    : [];
  const leaders = Array.isArray(plan.leaders)
    ? (plan.leaders as unknown[]).slice(0, 8).map((rowLeaders) =>
        Array.isArray(rowLeaders) ? rowLeaders.map((id) => clean(id, 40)).slice(0, 40) : [],
      )
    : [];

  return {
    ok: true,
    eventId: event.id,
    eventTitle: event.title,
    eventDate: event.eventDate,
    session: {
      id: clean(row.id, 64),
      title: clean(row.title, 80),
      groupSize: row.group_size,
      rounds: row.rounds,
      modes,
      roster,
      createdAt: row.created_at,
      plan: {
        roundCount: Math.max(1, Math.min(8, Number(plan.roundCount) || cards[0]?.rounds.length || row.rounds)),
        sizes,
        modes: normalizeModes(plan.modes ?? modes, row.rounds),
        at: Number(plan.at) || Date.now(),
        cards,
        roundGroups,
        leaders,
        preservedFirstRound: Boolean(plan.preservedFirstRound),
        lateJoiners: Array.isArray(plan.lateJoiners)
          ? plan.lateJoiners.map((id) => clean(id, 40)).filter(Boolean).slice(0, 200)
          : [],
      },
    },
  };
}

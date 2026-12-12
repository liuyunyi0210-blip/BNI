import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export const MATCH_MODES = ["resource", "chain", "clients"] as const;
export type MatchMode = (typeof MATCH_MODES)[number];

export type MatchFeedbackEdge = {
  round: number;
  giver: string;
  receiver: string;
  kind: "network" | "business";
  reporter?: string;
};

export type MatchFeedbackEntry = {
  round: number;
  mate: string;
  giveNetwork?: boolean;
  recvNetwork?: boolean;
  giveBusiness?: boolean;
  recvBusiness?: boolean;
};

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
    if (entry.giveNetwork) edges.push({ round, giver: who, receiver: mate, kind: "network", reporter: who });
    if (entry.recvNetwork) edges.push({ round, giver: mate, receiver: who, kind: "network", reporter: who });
    if (entry.giveBusiness) edges.push({ round, giver: who, receiver: mate, kind: "business", reporter: who });
    if (entry.recvBusiness) edges.push({ round, giver: mate, receiver: who, kind: "business", reporter: who });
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
}): Promise<{ id: string }> {
  const id = randomBytes(18).toString("base64url");
  const groupSize = Math.max(2, Math.min(8, Number(input.groupSize) || 4));
  const rounds = Math.max(1, Math.min(8, Number(input.rounds) || 3));
  const modes = normalizeModes(input.modes, rounds);
  const roster = Array.isArray(input.roster)
    ? Array.from(
        new Set(input.roster.map((name) => clean(name, 20)).filter(Boolean)),
      )
    : [];
  const devices =
    input.devices && typeof input.devices === "object" && !Array.isArray(input.devices)
      ? (input.devices as Record<string, unknown>)
      : {};
  const tokens: Record<string, string> = {};
  const claims: Record<string, string> = {};
  for (const name of roster) {
    tokens[name] = randomBytes(18).toString("base64url");
    const key = clean(devices[name], 80);
    if (key) claims[name] = deviceHash(key);
  }
  await sql(
    `insert into match_sessions (id, title, group_size, rounds, modes_json, plan_json, roster_json, tokens_json, claims_json)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb)`,
    [
      id,
      clean(input.title, 80),
      groupSize,
      rounds,
      JSON.stringify(modes),
      JSON.stringify(input.plan ?? {}),
      JSON.stringify(roster),
      JSON.stringify(tokens),
      JSON.stringify(claims),
    ],
  );
  // 不回傳任何憑證。結果連結不能兌換同步憑證；只有會員自己手機上的登錄鑰匙可以。
  return { id };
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

export async function listMatchFeedback(sessionId: string) {
  const sid = clean(sessionId, 64);
  if (!sid) return { edges: [] as MatchFeedbackEdge[], reporters: [] as string[] };
  const rows = await sql<{
    round: number;
    giver: string;
    receiver: string;
    kind: "network" | "business";
    reporter: string;
  }>(
    `select round, giver, receiver, kind, reporter
     from match_feedback
     where session_id = $1
     order by created_at asc, id asc`,
    [sid],
  );
  const reporters = Array.from(
    new Set(rows.map((row) => clean(row.reporter, 20)).filter((name) => name && name !== "__host__")),
  );
  return {
    edges: rows.map((row) => ({
      round: row.round,
      giver: row.giver,
      receiver: row.receiver,
      kind: row.kind === "business" ? ("business" as const) : ("network" as const),
      reporter: row.reporter,
    })),
    reporters,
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
  const who = verified.name;

  const edges = edgesFromEntries(who, entries);
  await sql(`delete from match_feedback where session_id = $1 and reporter = $2`, [sessionId, who]);
  for (const edge of edges) {
    await sql(
      `insert into match_feedback (session_id, reporter, round, giver, receiver, kind)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (session_id, round, giver, receiver, kind) do nothing`,
      [sessionId, who, edge.round, edge.giver, edge.receiver, edge.kind],
    );
  }
  // 會員同步只回傳本人資料，避免單一 token 洩漏全場引薦統計。
  return {
    reporter: who,
    edges: edges.map((edge) => ({
      round: edge.round,
      giver: edge.giver,
      receiver: edge.receiver,
      kind: edge.kind,
      reporter: who,
    })),
    saved: edges.length,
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
    const kind = edge.kind === "business" ? "business" : "network";
    if (!giver || !receiver || giver === receiver) continue;
    if (!Number.isInteger(round) || round < 1 || round > 8) continue;
    if (roster.size && (!roster.has(giver) || !roster.has(receiver))) continue;
    const before = await sql<{ id: number }>(
      `select id from match_feedback
       where session_id = $1 and round = $2 and giver = $3 and receiver = $4 and kind = $5
       limit 1`,
      [session.id, round, giver, receiver, kind],
    );
    if (before.length) continue;
    await sql(
      `insert into match_feedback (session_id, reporter, round, giver, receiver, kind)
       values ($1, '__host__', $2, $3, $4, $5)
       on conflict (session_id, round, giver, receiver, kind) do nothing`,
      [session.id, round, giver, receiver, kind],
    );
    added += 1;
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

import { sql } from "./db";
import { CHAPTERS, GUEST_CHAPTER, MEMBER_CSV_HEADERS, canonicalChapter, isGuestChapter, type MemberCsvHeader } from "./constants";

export type Member = {
  id: number;
  name: string;
  chapter: string;
  role: string;
  company: string;
  industry: string;
  chain: string;
  have: string;
  want: string;
  phone: string;
  email: string;
  notes: string;
  registered: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
};

/** 名單列額外帶目前開啟場次的現場報到。網路已報名是 registered，兩者分開。 */
export type RosterMember = Member & { checked_in: boolean };

export type PublicMember = Pick<
  Member,
  "id" | "name" | "chapter" | "role" | "company" | "industry" | "chain" | "have" | "want"
>;

export type MemberInput = {
  name: string;
  chapter?: string;
  role?: string;
  company?: string;
  industry?: string;
  chain?: string;
  have?: string;
  want?: string;
  phone?: string;
  email?: string;
  notes?: string;
  registered?: boolean;
  active?: boolean;
};

function clean(value: unknown, max = 200): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function knownChapter(value: unknown): string {
  const text = canonicalChapter(clean(value, 40));
  return (CHAPTERS as readonly string[]).includes(text) ? text : text;
}

/** 自行登錄：來賓只要求姓名、公司、服務。會員 API 仍只強制姓名，其餘維持表單驗證。 */
export function validateSelfRegistration(input: MemberInput): { error: string } | null {
  const name = clean(input.name, 40);
  if (!name) return { error: "姓名必填" };
  if (!isGuestChapter(clean(input.chapter, 40))) return null;
  if (!clean(input.company, 80)) return { error: "公司必填" };
  if (!clean(input.have, 240) && !clean(input.industry, 40)) return { error: "服務必填" };
  return null;
}

/** 來賓自行登錄只保留姓名、分會、公司、服務，寫進行業與「有的資源」方便型錄與媒合。 */
export function normalizeSelfRegistration(input: MemberInput): MemberInput {
  if (!isGuestChapter(String(input.chapter || ""))) return input;
  const service = clean(input.have, 240) || clean(input.industry, 40);
  return {
    ...input,
    chapter: GUEST_CHAPTER,
    role: "",
    industry: clean(service, 40),
    chain: "",
    have: service,
    want: "",
  };
}

export function normalizeMember(input: MemberInput): MemberInput | { error: string } {
  const name = clean(input.name, 40);
  if (!name) return { error: "姓名必填" };
  return {
    name,
    chapter: knownChapter(input.chapter),
    role: clean(input.role, 40),
    company: clean(input.company, 80),
    industry: clean(input.industry, 40),
    chain: clean(input.chain, 120),
    have: clean(input.have, 240),
    want: clean(input.want, 240),
    phone: clean(input.phone, 40),
    email: clean(input.email, 80),
    notes: clean(input.notes, 240),
    active: input.active !== false,
  };
}

function memberWhere(opts: {
  q?: string;
  chapter?: string;
  includeInactive?: boolean;
  registeredOnly?: boolean;
  checkedInOnly?: boolean;
}): { where: string[]; params: unknown[] } {
  const params: unknown[] = [];
  const where: string[] = [];
  if (!opts.includeInactive) where.push("active = true");
  if (opts.registeredOnly) where.push("registered = true");
  if (opts.checkedInOnly) where.push("checked_in = true");
  if (opts.chapter) {
    params.push(canonicalChapter(opts.chapter));
    where.push(`chapter = $${params.length}`);
  }
  if (opts.q) {
    params.push(`%${opts.q}%`);
    const i = params.length;
    where.push(
      `(name ilike $${i} or company ilike $${i} or industry ilike $${i} or have ilike $${i} or want ilike $${i} or role ilike $${i})`,
    );
  }
  return { where, params };
}

/** 與 event_checkins 寫入時的姓名／分會鍵相同：收空白、轉小寫。 */
function checkedInExpr(alias: string): string {
  const nameKey = `lower(regexp_replace(btrim(${alias}.name), '\\s+', ' ', 'g'))`;
  const chapterKey = `lower(regexp_replace(regexp_replace(btrim(${alias}.chapter), '分會$', ''), '\\s+', ' ', 'g'))`;
  return `exists (
      select 1 from event_checkins c
      where c.event_id = (select id from open_event)
        and c.name_key = ${nameKey}
        and c.chapter_key = ${chapterKey}
    )`;
}

/**
 * 正式名單，再加上還沒寫進 members、仍在待審的訪客。
 * 訪客送出一律進待審；公開型錄與報到名單會立刻帶入 pending（不必等核准就能出現），
 * 正式 members 列仍需主辦核准。已在名單上的人，待審更新不會蓋掉正式資料。待審列用負的 id。
 * checked_in 只看目前開啟的場次，跟 registered（網路已報名）分開。
 */
function rosterQuery(opts: {
  q?: string;
  chapter?: string;
  includeInactive?: boolean;
  registeredOnly?: boolean;
  checkedInOnly?: boolean;
}, columns: string): { sqlText: string; params: unknown[] } {
  const { where, params } = memberWhere(opts);
  const sqlText = `with open_event as (
      select id from match_events where status = 'open' order by event_date desc, id desc limit 1
    ),
    official as (
      select m.id, m.name, m.chapter, m.role, m.company, m.industry, m.chain, m.have, m.want,
             m.phone, m.email, m.notes, m.registered, m.active, m.created_at, m.updated_at,
             ${checkedInExpr("m")} as checked_in
      from members m
    ),
    pending_only as (
      select -s.id as id, s.name, s.chapter, s.role, s.company, s.industry, s.chain, s.have, s.want,
             ''::text as phone, ''::text as email, '待審'::text as notes, true as registered, true as active,
             s.created_at, s.created_at as updated_at,
             ${checkedInExpr("s")} as checked_in
      from member_submissions s
      where s.status = 'pending'
        and not exists (
          select 1 from members m
          where m.active = true
            and lower(m.name) = lower(s.name)
            and lower(m.chapter) = lower(s.chapter)
        )
    ),
    roster as (
      select * from official
      union all
      select * from pending_only
    )
    select ${columns} from roster${where.length ? ` where ${where.join(" and ")}` : ""} order by chapter, name`;
  return { sqlText, params };
}

export async function listMembers(opts: {
  q?: string;
  chapter?: string;
  includeInactive?: boolean;
  registeredOnly?: boolean;
  checkedInOnly?: boolean;
} = {}): Promise<RosterMember[]> {
  const { sqlText, params } = rosterQuery(opts, "*");
  const rows = await sql<RosterMember>(sqlText, params);
  return rows.map((row) => ({ ...row, chapter: canonicalChapter(row.chapter) }));
}

export async function countMembersByChapter(): Promise<{ chapter: string; count: number }[]> {
  const rows = await sql<{ chapter: string; count: string }>(
    "select chapter, count(*)::text as count from members where active = true group by chapter order by chapter",
  );
  return rows.map((row) => ({ chapter: row.chapter, count: Number(row.count) }));
}

/** 公開型錄：僅名片欄位，不含電話、信箱、備註。 */
export async function listPublicMembers(opts: {
  q?: string;
  chapter?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PublicMember[]> {
  const { sqlText: rosterSql, params } = rosterQuery(
    opts,
    "id, name, chapter, role, company, industry, chain, have, want",
  );
  const limit = Math.max(1, Math.min(100, Math.trunc(opts.limit || 50)));
  const offset = Math.max(0, Math.trunc(opts.offset || 0));
  params.push(limit + 1);
  const limitIndex = params.length;
  params.push(offset);
  const offsetIndex = params.length;
  const sqlText = `${rosterSql} limit $${limitIndex} offset $${offsetIndex}`;
  const rows = await sql<PublicMember>(sqlText, params);
  return rows.map((row) => ({ ...row, chapter: canonicalChapter(row.chapter) }));
}

export async function getMember(id: number): Promise<Member | null> {
  const rows = await sql<Member>("select * from members where id = $1", [id]);
  return rows[0] ?? null;
}

export async function createMember(input: MemberInput): Promise<Member | { error: string }> {
  const normalized = normalizeMember(input);
  if ("error" in normalized) return normalized;
  try {
    const rows = await sql<Member>(
      `insert into members
        (name, chapter, role, company, industry, chain, have, want, phone, email, notes, registered, active)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       returning *`,
      [
        normalized.name,
        normalized.chapter,
        normalized.role,
        normalized.company,
        normalized.industry,
        normalized.chain,
        normalized.have,
        normalized.want,
        normalized.phone,
        normalized.email,
        normalized.notes,
        input.registered === true,
        normalized.active !== false,
      ],
    );
    return rows[0];
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/unique|duplicate/i.test(message)) return { error: "同一分會已有同名會員" };
    throw error;
  }
}

export async function updateMember(
  id: number,
  input: MemberInput,
): Promise<Member | { error: string }> {
  const normalized = normalizeMember(input);
  if ("error" in normalized) return normalized;
  try {
    const rows = await sql<Member>(
      `update members set
        name = $2, chapter = $3, role = $4, company = $5, industry = $6, chain = $7,
        have = $8, want = $9, phone = $10, email = $11, notes = $12, active = $13,
        registered = coalesce($14::boolean, registered),
        updated_at = now()
       where id = $1
       returning *`,
      [
        id,
        normalized.name,
        normalized.chapter,
        normalized.role,
        normalized.company,
        normalized.industry,
        normalized.chain,
        normalized.have,
        normalized.want,
        normalized.phone,
        normalized.email,
        normalized.notes,
        normalized.active !== false,
        typeof input.registered === "boolean" ? input.registered : null,
      ],
    );
    return rows[0] ?? { error: "找不到這位會員" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/unique|duplicate/i.test(message)) return { error: "同一分會已有同名會員" };
    throw error;
  }
}

/** 訪客送出表單即視為網路已報名。現場報到另記在場次上，媒合只帶已報到的人。 */
export async function markMemberRegistered(name: string, chapter: string): Promise<void> {
  const who = name.trim();
  if (!who) return;
  await sql(
    `update members
     set registered = true, updated_at = now()
     where active = true and lower(name) = lower($1) and lower(chapter) = lower($2)`,
    [who, chapter.trim()],
  );
}

export async function deactivateMember(id: number): Promise<boolean> {
  const rows = await sql<{ id: number }>(
    "update members set active = false, updated_at = now() where id = $1 returning id",
    [id],
  );
  return rows.length > 0;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseMembersCsv(text: string): { rows: MemberInput[]; error?: string } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== "");
  if (!lines.length) return { rows: [], error: "檔案是空的" };
  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const index = new Map(header.map((h, i) => [h, i]));
  if (!index.has("name") && !index.has("姓名")) {
    return { rows: [], error: "CSV 第一列需要 name 或 姓名 欄位" };
  }
  const alias: Record<string, MemberCsvHeader> = {
    name: "name",
    姓名: "name",
    chapter: "chapter",
    分會: "chapter",
    role: "role",
    幹部職務: "role",
    職務: "role",
    company: "company",
    公司: "company",
    industry: "industry",
    行業: "industry",
    行業別: "industry",
    chain: "chain",
    產業鏈: "chain",
    have: "have",
    有的資源: "have",
    我有的資源: "have",
    want: "want",
    想要的資源: "want",
    phone: "phone",
    電話: "phone",
    email: "email",
    信箱: "email",
    notes: "notes",
    備註: "notes",
  };
  const mapped = MEMBER_CSV_HEADERS.map((key) => {
    for (const [label, field] of Object.entries(alias)) {
      if (field === key && index.has(label)) return index.get(label)!;
    }
    return -1;
  });

  const rows: MemberInput[] = [];
  for (const line of lines.slice(1)) {
    const cols = parseCsvLine(line);
    const get = (field: MemberCsvHeader) => {
      const i = mapped[MEMBER_CSV_HEADERS.indexOf(field)];
      return i >= 0 ? cols[i] ?? "" : "";
    };
    const name = get("name");
    if (!clean(name)) continue;
    rows.push({
      name,
      chapter: get("chapter"),
      role: get("role"),
      company: get("company"),
      industry: get("industry"),
      chain: get("chain"),
      have: get("have"),
      want: get("want"),
      phone: get("phone"),
      email: get("email"),
      notes: get("notes"),
    });
  }
  return { rows };
}

export function membersToCsv(rows: Member[]): string {
  const escape = (value: string) => {
    let text = String(value ?? "");
    // 避免試算表把欄位當公式執行
    if (/^[=+\-@]/.test(text)) text = "'" + text;
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const lines = [MEMBER_CSV_HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      MEMBER_CSV_HEADERS.map((key) => escape(String(row[key] ?? ""))).join(","),
    );
  }
  return lines.join("\n") + "\n";
}

export async function importMembers(
  rows: MemberInput[],
  mode: "upsert" | "skip" = "upsert",
): Promise<{ inserted: number; updated: number; skipped: number; errors: string[] }> {
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (const [index, row] of rows.entries()) {
    const normalized = normalizeMember(row);
    if ("error" in normalized) {
      errors.push(`第 ${index + 2} 列：${normalized.error}`);
      continue;
    }
    const existing = await sql<{ id: number }>(
      `select id from members
       where active = true and lower(name) = lower($1) and lower(chapter) = lower($2)
       limit 1`,
      [normalized.name, normalized.chapter],
    );
    if (existing[0]) {
      if (mode === "skip") {
        skipped += 1;
        continue;
      }
      const result = await updateMember(existing[0].id, normalized);
      if ("error" in result) errors.push(`第 ${index + 2} 列：${result.error}`);
      else updated += 1;
    } else {
      const result = await createMember(normalized);
      if ("error" in result) errors.push(`第 ${index + 2} 列：${result.error}`);
      else inserted += 1;
    }
  }
  return { inserted, updated, skipped, errors };
}

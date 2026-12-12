import { randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { createMember, markMemberRegistered, normalizeMember, updateMember, type MemberInput } from "./members";

export type { MemberInput };

export type Submission = {
  id: number;
  name: string;
  chapter: string;
  role: string;
  company: string;
  industry: string;
  chain: string;
  have: string;
  want: string;
  edit_token: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
};

/** 待審佇列上限：避免匿名灌爆導致正常報名全被擋。 */
export const PENDING_CAP = 50;
const PENDING_TTL_DAYS = 30;

function newEditToken(): string {
  return randomBytes(24).toString("hex");
}

function tokenMatches(expected: string, provided: string): boolean {
  const a = Buffer.from(String(expected || ""), "utf8");
  const b = Buffer.from(String(provided || ""), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

const PENDING_OWNED =
  "此姓名分會已有待審，請用原裝置繼續編輯，或洽主辦清空待審後再送。";

async function updatePendingSubmission(
  id: number,
  normalized: MemberInput,
  editToken: string,
): Promise<Submission | { error: string }> {
  const rows = await sql<Submission>(
    `update member_submissions set
      name = $2, chapter = $3, role = $4, company = $5, industry = $6,
      chain = $7, have = $8, want = $9, edit_token = $10, created_at = now()
     where id = $1 and status = 'pending'
     returning *`,
    [
      id,
      normalized.name,
      normalized.chapter || "",
      normalized.role || "",
      normalized.company || "",
      normalized.industry || "",
      normalized.chain || "",
      normalized.have || "",
      normalized.want || "",
      editToken,
    ],
  );
  return rows[0] ?? { error: "無法更新待審申請" };
}

export async function listPendingSubmissions(): Promise<Submission[]> {
  return sql<Submission>(
    `select id, name, chapter, role, company, industry, chain, have, want, status, created_at, reviewed_at,
            '' as edit_token
     from member_submissions where status = 'pending' order by created_at desc limit 200`,
  );
}

async function findActiveMember(name: string, chapter: string) {
  const rows = await sql<{
    id: number;
    phone: string;
    email: string;
    notes: string;
  }>(
    `select id, phone, email, notes from members
     where active = true and lower(name) = lower($1) and lower(chapter) = lower($2)
     limit 1`,
    [name, chapter || ""],
  );
  return rows[0] ?? null;
}

export async function submitGuestProfile(
  input: MemberInput & { editToken?: string },
): Promise<
  | {
      ok: true;
      submission: Submission;
      replacedPending: boolean;
      editToken: string;
      updatesExisting: boolean;
      appliedDirect: boolean;
    }
  | { error: string }
> {
  const normalized = normalizeMember({
    name: input.name,
    chapter: input.chapter,
    role: input.role,
    company: input.company,
    industry: input.industry,
    chain: input.chain,
    have: input.have,
    want: input.want,
  });
  if ("error" in normalized) return normalized;

  await sql(
    `delete from member_submissions
     where status = 'pending' and created_at < now() - ($1::int * interval '1 day')`,
    [PENDING_TTL_DAYS],
  );

  const existingMember = await findActiveMember(normalized.name, normalized.chapter || "");
  const providedToken = String(input.editToken || "").trim();

  // 原裝置憑證：可更新自己的待審（含改名／分會）
  if (providedToken) {
    const owned = await sql<Submission>(
      `select * from member_submissions
       where status = 'pending' and edit_token = $1
       limit 1`,
      [providedToken],
    );
    if (owned[0]) {
      // 若改成與他人同名待審衝突，擋下
      const conflict = await sql<Submission>(
        `select id from member_submissions
         where status = 'pending'
           and id <> $1
           and lower(name) = lower($2)
           and lower(chapter) = lower($3)
         limit 1`,
        [owned[0].id, normalized.name, normalized.chapter || ""],
      );
      if (conflict[0]) return { error: PENDING_OWNED };

      const editToken = newEditToken();
      const updated = await updatePendingSubmission(owned[0].id, normalized, editToken);
      if ("error" in updated) return updated;
      const passed = await passIfNoExistingMember(updated, Boolean(existingMember));
      if ("error" in passed) return passed;
      await markMemberRegistered(passed.submission.name, passed.submission.chapter || "");
      return {
        ok: true,
        submission: passed.submission,
        replacedPending: true,
        editToken,
        updatesExisting: Boolean(existingMember),
        appliedDirect: passed.appliedDirect,
      };
    }
  }

  // 同名同分會已有待審：僅原憑證可覆寫，避免他人竄改待審佇列
  const existingPending = await sql<Submission>(
    `select * from member_submissions
     where status = 'pending' and lower(name) = lower($1) and lower(chapter) = lower($2)
     order by created_at desc
     limit 1`,
    [normalized.name, normalized.chapter || ""],
  );
  if (existingPending[0]) {
    if (!providedToken || !tokenMatches(existingPending[0].edit_token, providedToken)) {
      return { error: PENDING_OWNED };
    }
    const editToken = newEditToken();
    const updated = await updatePendingSubmission(existingPending[0].id, normalized, editToken);
    if ("error" in updated) return updated;
    const passed = await passIfNoExistingMember(updated, Boolean(existingMember));
    if ("error" in passed) return passed;
    await markMemberRegistered(passed.submission.name, passed.submission.chapter || "");
    return {
      ok: true,
      submission: passed.submission,
      replacedPending: true,
      editToken,
      updatesExisting: Boolean(existingMember),
      appliedDirect: passed.appliedDirect,
    };
  }

  const pendingCount = await sql<{ count: string }>(
    `select count(*)::text as count from member_submissions where status = 'pending'`,
  );
  if (Number(pendingCount[0]?.count || 0) >= PENDING_CAP) {
    return { error: "待審申請過多，請稍後再試或洽主辦" };
  }

  const editToken = newEditToken();
  const rows = await sql<Submission>(
    `insert into member_submissions
      (name, chapter, role, company, industry, chain, have, want, status, edit_token)
     values ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9)
     returning *`,
    [
      normalized.name,
      normalized.chapter || "",
      normalized.role || "",
      normalized.company || "",
      normalized.industry || "",
      normalized.chain || "",
      normalized.have || "",
      normalized.want || "",
      editToken,
    ],
  );
  const passed = await passIfNoExistingMember(rows[0], Boolean(existingMember));
  if ("error" in passed) return passed;
  await markMemberRegistered(passed.submission.name, passed.submission.chapter || "");
  return {
    ok: true,
    submission: passed.submission,
    replacedPending: false,
    editToken,
    updatesExisting: Boolean(existingMember),
    appliedDirect: passed.appliedDirect,
  };
}

/** 正式名單沒有這個人時，待審直接通過並寫入名單。已有資料則留待主辦核准。 */
async function passIfNoExistingMember(
  submission: Submission,
  existingMember: boolean,
): Promise<{ submission: Submission; appliedDirect: boolean } | { error: string }> {
  if (existingMember) return { submission, appliedDirect: false };
  const applied = await approveAsMember(submission);
  if ("error" in applied) return applied;
  const rows = await sql<Submission>(
    `update member_submissions
     set status = 'approved', reviewed_at = now()
     where id = $1 and status = 'pending'
     returning *`,
    [submission.id],
  );
  return { submission: rows[0] ?? submission, appliedDirect: true };
}

/** 核准：正式名單沒有同名則新增；已有則更新名片欄（保留電話／信箱）。 */
async function approveAsMember(row: Submission): Promise<{ ok: true; updated: boolean } | { error: string }> {
  const normalized = normalizeMember({
    name: row.name,
    chapter: row.chapter,
    role: row.role,
    company: row.company,
    industry: row.industry,
    chain: row.chain,
    have: row.have,
    want: row.want,
  });
  if ("error" in normalized) return normalized;

  const existing = await findActiveMember(normalized.name, normalized.chapter || "");
  if (existing) {
    const updated = await updateMember(existing.id, {
      ...normalized,
      phone: existing.phone || "",
      email: existing.email || "",
      notes: existing.notes || "由訪客申請更新",
      active: true,
    });
    if ("error" in updated) return updated;
    return { ok: true, updated: true };
  }

  const created = await createMember({
    ...normalized,
    notes: "由訪客申請核准",
  });
  if ("error" in created) return created;
  return { ok: true, updated: false };
}

export async function reviewSubmission(
  id: number,
  action: "approve" | "reject",
): Promise<{ ok: true; updatedExisting?: boolean } | { error: string }> {
  const rows = await sql<Submission>(
    `select * from member_submissions where id = $1 and status = 'pending' limit 1`,
    [id],
  );
  const row = rows[0];
  if (!row) return { error: "找不到待審申請" };

  if (action === "reject") {
    await sql(
      `update member_submissions set status = 'rejected', reviewed_at = now() where id = $1`,
      [id],
    );
    return { ok: true };
  }

  const result = await approveAsMember(row);
  if ("error" in result) return result;

  await sql(
    `update member_submissions set status = 'approved', reviewed_at = now() where id = $1`,
    [id],
  );
  return { ok: true, updatedExisting: result.updated };
}

/** 主辦一鍵核准全部待審（需已通過主辦驗證的呼叫端）。 */
export async function approveAllPending(): Promise<{
  approved: number;
  updatedExisting: number;
  failed: number;
}> {
  const pending = await listPendingSubmissions();
  let approved = 0;
  let updatedExisting = 0;
  let failed = 0;
  for (const row of pending) {
    const result = await reviewSubmission(row.id, "approve");
    if ("error" in result) {
      failed += 1;
      continue;
    }
    approved += 1;
    if (result.updatedExisting) updatedExisting += 1;
  }
  return { approved, updatedExisting, failed };
}

/** 主辦清空全部待審（不寫入正式名單）。 */
export async function clearAllPending(): Promise<{ cleared: number }> {
  const rows = await sql<{ id: number }>(
    `update member_submissions
     set status = 'rejected', reviewed_at = now()
     where status = 'pending'
     returning id`,
  );
  return { cleared: rows.length };
}

import { randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { createMember, normalizeMember, updateMember, type MemberInput } from "./members";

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
const ROSTER_UPDATE_PIN_MIN = 8;

/** 對外統一錯誤，避免洩漏細節。 */
const SUBMIT_BLOCKED = "送出失敗，請洽主辦處理，或用原裝置繼續編輯。";
const VERIFY_REQUIRED =
  "已在正式名單：請填與主辦相符的手機／信箱、個人更新連結，或主辦提供的名單更新碼。";

function newEditToken(): string {
  return randomBytes(24).toString("hex");
}

function safeEqualText(expected: string, provided: string): boolean {
  const a = Buffer.from(String(expected || ""), "utf8");
  const b = Buffer.from(String(provided || ""), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function normalizePhone(value: unknown): string {
  return String(value ?? "").replace(/\D+/g, "").slice(0, 20);
}

function normalizeEmail(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 80);
}

function rosterUpdatePin(): string {
  return process.env.ROSTER_UPDATE_PIN?.trim() || "";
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
    self_edit_token: string;
  }>(
    `select id, phone, email, notes, coalesce(self_edit_token, '') as self_edit_token from members
     where active = true and lower(name) = lower($1) and lower(chapter) = lower($2)
     limit 1`,
    [name, chapter || ""],
  );
  return rows[0] ?? null;
}

async function ensureMemberSelfEditToken(memberId: number, current: string): Promise<string> {
  const existing = String(current || "").trim();
  if (existing) return existing;
  const token = newEditToken();
  await sql(`update members set self_edit_token = $2 where id = $1 and self_edit_token = ''`, [
    memberId,
    token,
  ]);
  const rows = await sql<{ self_edit_token: string }>(
    `select coalesce(self_edit_token, '') as self_edit_token from members where id = $1`,
    [memberId],
  );
  return rows[0]?.self_edit_token || token;
}

function verifyExistingMemberProof(opts: {
  member: { phone: string; email: string; self_edit_token: string };
  editToken?: string;
  phone?: string;
  email?: string;
  updatePin?: string;
}): boolean {
  const providedToken = String(opts.editToken || "").trim();
  if (providedToken && safeEqualText(opts.member.self_edit_token, providedToken)) {
    return true;
  }

  const memberPhone = normalizePhone(opts.member.phone);
  const providedPhone = normalizePhone(opts.phone);
  if (memberPhone && providedPhone && safeEqualText(memberPhone, providedPhone)) {
    return true;
  }

  const memberEmail = normalizeEmail(opts.member.email);
  const providedEmail = normalizeEmail(opts.email);
  if (memberEmail && providedEmail && safeEqualText(memberEmail, providedEmail)) {
    return true;
  }

  const pin = rosterUpdatePin();
  const providedPin = String(opts.updatePin || "").trim();
  if (pin.length >= ROSTER_UPDATE_PIN_MIN && providedPin && safeEqualText(pin, providedPin)) {
    return true;
  }

  return false;
}

export async function submitGuestProfile(
  input: MemberInput & { editToken?: string; updatePin?: string },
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
    phone: input.phone,
    email: input.email,
  });
  if ("error" in normalized) return normalized;

  await sql(
    `delete from member_submissions
     where status = 'pending' and created_at < now() - ($1::int * interval '1 day')`,
    [PENDING_TTL_DAYS],
  );

  const existingMember = await findActiveMember(normalized.name, normalized.chapter || "");

  // 已在正式名單：需通過驗證後直接更新名片欄，不進待審。
  if (existingMember) {
    const memberToken = await ensureMemberSelfEditToken(
      existingMember.id,
      existingMember.self_edit_token,
    );
    const verified = verifyExistingMemberProof({
      member: { ...existingMember, self_edit_token: memberToken },
      editToken: input.editToken,
      phone: input.phone,
      email: input.email,
      updatePin: input.updatePin,
    });
    if (!verified) {
      return { error: VERIFY_REQUIRED };
    }

    const nextPhone =
      existingMember.phone ||
      (normalizePhone(input.phone) ? String(input.phone || "").trim().slice(0, 40) : "");
    const nextEmail =
      existingMember.email ||
      (normalizeEmail(input.email) ? String(input.email || "").trim().slice(0, 80) : "");

    const updated = await updateMember(existingMember.id, {
      ...normalized,
      phone: nextPhone,
      email: nextEmail,
      notes: existingMember.notes || "由問卷直接更新",
      active: true,
    });
    if ("error" in updated) return updated;

    await sql(
      `update member_submissions
       set status = 'approved', reviewed_at = now()
       where status = 'pending'
         and lower(name) = lower($1)
         and lower(chapter) = lower($2)`,
      [normalized.name, normalized.chapter || ""],
    );

    const synthetic: Submission = {
      id: 0,
      name: updated.name,
      chapter: updated.chapter,
      role: updated.role,
      company: updated.company,
      industry: updated.industry,
      chain: updated.chain,
      have: updated.have,
      want: updated.want,
      edit_token: memberToken,
      status: "approved",
      created_at: new Date().toISOString(),
      reviewed_at: new Date().toISOString(),
    };
    return {
      ok: true,
      submission: synthetic,
      replacedPending: false,
      editToken: memberToken,
      updatesExisting: true,
      appliedDirect: true,
    };
  }

  const pendingCount = await sql<{ count: string }>(
    `select count(*)::text as count from member_submissions where status = 'pending'`,
  );
  if (Number(pendingCount[0]?.count || 0) >= PENDING_CAP) {
    return { error: "待審申請過多，請稍後再試或洽主辦" };
  }

  const providedToken = String(input.editToken || "").trim();

  if (providedToken) {
    const owned = await sql<Submission>(
      `select * from member_submissions
       where status = 'pending' and edit_token = $1
       limit 1`,
      [providedToken],
    );
    if (owned[0]) {
      const conflict = await sql<Submission>(
        `select id from member_submissions
         where status = 'pending'
           and id <> $1
           and lower(name) = lower($2)
           and lower(chapter) = lower($3)
         limit 1`,
        [owned[0].id, normalized.name, normalized.chapter || ""],
      );
      if (conflict[0]) {
        return { error: SUBMIT_BLOCKED };
      }

      const rows = await sql<Submission>(
        `update member_submissions set
          name = $2, chapter = $3, role = $4, company = $5, industry = $6,
          chain = $7, have = $8, want = $9, created_at = now()
         where id = $1 and edit_token = $10 and status = 'pending'
         returning *`,
        [
          owned[0].id,
          normalized.name,
          normalized.chapter || "",
          normalized.role || "",
          normalized.company || "",
          normalized.industry || "",
          normalized.chain || "",
          normalized.have || "",
          normalized.want || "",
          providedToken,
        ],
      );
      if (!rows[0]) return { error: "無法更新待審申請" };
      return {
        ok: true,
        submission: rows[0],
        replacedPending: true,
        editToken: providedToken,
        updatesExisting: false,
        appliedDirect: false,
      };
    }
  }

  const existing = await sql<Submission>(
    `select id from member_submissions
     where status = 'pending' and lower(name) = lower($1) and lower(chapter) = lower($2)
     limit 1`,
    [normalized.name, normalized.chapter || ""],
  );

  if (existing[0]) {
    return { error: SUBMIT_BLOCKED };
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
  return {
    ok: true,
    submission: rows[0],
    replacedPending: false,
    editToken,
    updatesExisting: false,
    appliedDirect: false,
  };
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

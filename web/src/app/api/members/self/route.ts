import type { MemberInput } from "../../../../lib/members";
import { submitGuestProfile } from "../../../../lib/submissions";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
  sleep,
} from "../../../../lib/rate-limit";

export const dynamic = "force-dynamic";

const SELF_WINDOW_MS = 60 * 60 * 1000;
const SELF_MAX_PER_HOUR = 8;
const SELF_DAY_MS = 24 * 60 * 60 * 1000;
const SELF_MAX_PER_DAY = 20;
const SELF_GLOBAL_PER_HOUR = 200;
const SELF_GLOBAL_PER_DAY = 600;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 訪客送出媒合資料：名單裡沒有這個人就直接寫入；已有資料才留待審。 */
export async function POST(request: Request) {
  const identity = rateIdentity(request);

  let body: MemberInput & {
    editToken?: string;
    website?: string;
    formStartedAt?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  if (String(body.website || "").trim()) {
    await sleep(300);
    return Response.json(
      { ok: true, pending: true, replacedPending: false, message: "已送出待審申請，主辦核准後才會進正式名單。" },
      { status: 200, headers: headersFor(identity) },
    );
  }

  const started = Number(body.formStartedAt);
  if (!Number.isFinite(started) || Date.now() - started < 2500 || Date.now() - started > 6 * 60 * 60 * 1000) {
    return Response.json(
      { error: "請稍候再送出，或重新整理頁面後再試" },
      { status: 400, headers: headersFor(identity) },
    );
  }

  if (
    await rateLimitExceededPair(identity.id, "self-submit", {
      windowMs: SELF_WINDOW_MS,
      max: SELF_MAX_PER_HOUR,
      globalMax: SELF_GLOBAL_PER_HOUR,
    }) ||
    await rateLimitExceededPair(identity.id, "self-submit-day", {
      windowMs: SELF_DAY_MS,
      max: SELF_MAX_PER_DAY,
      globalMax: SELF_GLOBAL_PER_DAY,
    })
  ) {
    return Response.json(
      { error: "送出過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  const result = await submitGuestProfile(body);
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400, headers: headersFor(identity) });
  }

  const updatesExisting = Boolean(result.updatesExisting);
  const appliedDirect = Boolean(result.appliedDirect);
  let message: string;
  if (appliedDirect) {
    message = "已寫入名單，現在就能在這個分會看到。";
  } else if (updatesExisting) {
    message = "已送出更新。這個人原本就在名單裡，請主辦核准後才會改正式資料。";
  } else if (result.replacedPending) {
    message = "已更新。名片會出現在公開型錄。";
  } else {
    message = "已送出。名片會出現在公開型錄。";
  }

  return Response.json(
    {
      ok: true,
      pending: !appliedDirect,
      appliedDirect,
      replacedPending: result.replacedPending,
      updatesExisting,
      editToken: result.editToken,
      member: {
        name: result.submission.name,
        chapter: result.submission.chapter,
        role: result.submission.role,
        company: result.submission.company,
        industry: result.submission.industry,
        chain: result.submission.chain,
        have: result.submission.have,
        want: result.submission.want,
      },
      message,
    },
    { status: 200, headers: headersFor(identity) },
  );
}

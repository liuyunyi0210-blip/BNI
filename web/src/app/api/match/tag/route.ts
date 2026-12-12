import { requireAdmin } from "../../../../lib/auth";
import { aiKeyConfigured, tagRoster, type TagPersonInput } from "../../../../lib/match-tags";
import {
  appendRateCookie,
  rateIdentity,
  rateLimitExceededPair,
} from "../../../../lib/rate-limit";
import { assertSameSiteMutation } from "../../../../lib/request-guard";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60 * 60 * 1000;

function headersFor(identity: ReturnType<typeof rateIdentity>) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  appendRateCookie(headers, identity);
  return headers;
}

/** 主持媒合前幫名單貼標：有 Gemini／OpenAI 金鑰用 AI，否則用規則。 */
export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (admin instanceof Response) return admin;
  const blocked = assertSameSiteMutation(request);
  if (blocked) return blocked;

  const identity = rateIdentity(request);
  if (
    await rateLimitExceededPair(identity.id, "match-tag", {
      windowMs: WINDOW_MS,
      max: 60,
      globalMax: 400,
    })
  ) {
    return Response.json(
      { error: "貼標過於頻繁，請稍後再試" },
      { status: 429, headers: headersFor(identity) },
    );
  }

  let body: { people?: TagPersonInput[]; preferAi?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "JSON 格式不正確" }, { status: 400, headers: headersFor(identity) });
  }

  const people = Array.isArray(body.people) ? body.people.slice(0, 120) : [];
  if (people.length < 1) {
    return Response.json({ error: "請提供要貼標的人" }, { status: 400, headers: headersFor(identity) });
  }

  const tagged = await tagRoster(people, { preferAi: body.preferAi !== false });
  return Response.json(
    {
      ok: true,
      source: tagged.source,
      aiEnabled: aiKeyConfigured(),
      aiProvider: tagged.aiProvider || null,
      aiError: tagged.aiError || null,
      reusedAi: tagged.reusedAi,
      freshTagged: tagged.freshTagged,
      people: tagged.people,
    },
    { status: 200, headers: headersFor(identity) },
  );
}

/** 媒合用結構化標籤：先規則貼標；有 Gemini／OpenAI 金鑰再用 AI 補強。 */

export type MatchTags = {
  offer: string[];
  want: string[];
  clients: string[];
  chains: string[];
  source: "rules" | "ai";
};

export type TagPersonInput = {
  id?: string;
  name?: string;
  industry?: string;
  chain?: string;
  have?: string;
  want?: string;
  /** 已有 AI 標籤時可帶回，伺服器會沿用、不再重貼。 */
  tags?: Partial<MatchTags> | null;
};

const GENERIC = new Set(
  "服務 公司 企業 客戶 資源 合作 介紹 專業 有限 股份 我們 可以 以及 一個 需求 朋友 處理 認識 能夠 希望 提供 幫忙 引薦 想要 需要 一下 這個 那個 方面 相關 業務 產品 方案 規劃 管理 顧問 諮詢 能介紹".split(
    " ",
  ),
);

/** 同義詞 → 正規標籤 */
const CANON: Array<{ tag: string; keys: string[] }> = [
  { tag: "會計師", keys: ["會計師", "會計", "記帳", "稅務", "審計", "簽證"] },
  { tag: "設計師", keys: ["設計師", "室內設計", "裝潢設計", "平面設計", "品牌設計"] },
  { tag: "裝修", keys: ["裝修", "營造", "工班", "建材", "統包", "修繕"] },
  { tag: "行銷", keys: ["行銷", "廣告", "品牌曝光", "網路行銷", "社群經營"] },
  { tag: "保險", keys: ["保險", "壽險", "產險", "保經"] },
  { tag: "法律", keys: ["法律", "律師", "合約", "訴訟"] },
  { tag: "攝影", keys: ["攝影", "形象照", "動態影像", "錄影"] },
  { tag: "企管顧問", keys: ["企管顧問", "企業內訓", "顧問", "教練"] },
  { tag: "中小企業主", keys: ["中小企業主", "中小企業", "老闆", "負責人"] },
  { tag: "屋主", keys: ["屋主", "有裝修需求", "裝潢需求", "住宅"] },
  { tag: "醫師", keys: ["醫師", "診所", "醫療"] },
  { tag: "房仲", keys: ["房仲", "不動產", "仲介"] },
  { tag: "餐飲", keys: ["餐飲", "餐廳", "小吃"] },
  { tag: "教育", keys: ["教育", "補習", "課程", "講師"] },
];

const CLIENT_CANON: Array<{ tag: string; keys: string[] }> = [
  { tag: "中小企業主", keys: ["中小企業主", "中小企業", "老闆", "負責人"] },
  { tag: "屋主", keys: ["屋主", "有裝修需求", "裝潢需求", "住宅"] },
  { tag: "醫師", keys: ["醫師", "診所", "病患", "醫療"] },
  { tag: "房仲客", keys: ["買房", "賣房", "租屋"] },
  { tag: "餐飲客", keys: ["用餐", "餐廳客"] },
];

function clean(value: unknown, max = 240): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** 保留換行，避免「目標客戶／業務人脈」被黏成同一行。 */
function cleanKeepLines(value: unknown, max = 400): string {
  return String(value ?? "")
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, max);
}

function uniq(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const text = clean(item, 24);
    if (!text || GENERIC.has(text) || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out.slice(0, 12);
}

function splitPieces(text: string): string[] {
  return clean(text, 400)
    .split(/[、,，;；。.!！？?／/|｜:\n：]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
}

function canonicalize(raw: string, table: Array<{ tag: string; keys: string[] }> = CANON): string[] {
  const text = clean(raw, 40);
  if (!text) return [];
  const hits: string[] = [];
  for (const row of table) {
    if (row.keys.some((key) => text.includes(key))) hits.push(row.tag);
  }
  if (hits.length) return hits;
  if (text.length <= 12 && !GENERIC.has(text)) return [text];
  return [];
}

function extractClients(want: string): string[] {
  const lines = cleanKeepLines(want).split(/\n+/);
  const clients: string[] = [];
  for (const line of lines) {
    const trimmed = clean(line, 120);
    const matched = trimmed.match(/^(?:目標客戶|客戶)\s*[:：]\s*(.*)$/);
    if (!matched?.[1]) continue;
    // 若同一行誤黏了「業務人脈」，只取客群段。
    const segment = matched[1].split(/(?:業務人脈|人脈)\s*[:：]/)[0] || "";
    clients.push(...splitPieces(segment));
  }
  if (clients.length) return clients.flatMap((piece) => canonicalize(piece, CLIENT_CANON));
  return [];
}

function extractWantPeople(want: string): string[] {
  const lines = cleanKeepLines(want).split(/\n+/);
  const people: string[] = [];
  const leftover: string[] = [];
  for (const line of lines) {
    const trimmed = clean(line, 120);
    const matched = trimmed.match(/^(?:業務人脈|人脈)\s*[:：]\s*(.*)$/);
    if (matched) {
      if (matched[1]) people.push(...splitPieces(matched[1]));
      continue;
    }
    // 同一行同時有客群與人脈時，把人脈段拆出來。
    const inline = trimmed.match(/^(?:目標客戶|客戶)\s*[:：].*?(?:業務人脈|人脈)\s*[:：]\s*(.*)$/);
    if (inline?.[1]) {
      people.push(...splitPieces(inline[1]));
      continue;
    }
    if (/^(?:目標客戶|客戶)\s*[:：]/.test(trimmed)) continue;
    if (trimmed) leftover.push(trimmed);
  }
  const source = people.length ? people : leftover.flatMap(splitPieces);
  return source.flatMap((piece) => canonicalize(piece));
}

function extractOffer(have: string, industry: string): string[] {
  const pieces = [...splitPieces(have), ...splitPieces(industry)];
  return pieces.flatMap((piece) => canonicalize(piece));
}

function extractChains(chain: string): string[] {
  return uniq(
    clean(chain, 120)
      .split(/[、,，;；|/]+/)
      .map((part) => part.trim())
      .filter(Boolean),
  );
}

export function tagPersonRules(person: TagPersonInput): MatchTags {
  return {
    offer: uniq(extractOffer(clean(person.have), clean(person.industry, 40))),
    want: uniq(extractWantPeople(cleanKeepLines(person.want))),
    clients: uniq(extractClients(cleanKeepLines(person.want))),
    chains: extractChains(clean(person.chain, 120)),
    source: "rules",
  };
}

function overlap(a: string[], b: string[]): string[] {
  const other = new Set(b);
  return a.filter((tag) => other.has(tag));
}

export function tagOverlap(a: string[] | undefined, b: string[] | undefined): string[] {
  return overlap(Array.isArray(a) ? a : [], Array.isArray(b) ? b : []);
}

type AiTagged = {
  id?: string;
  name?: string;
  offer?: string[];
  want?: string[];
  clients?: string[];
  chains?: string[];
};

type AiProvider = { kind: "gemini" | "openai"; key: string };

/** Gemini 金鑰常以 AIza 開頭；若誤填在 OPENAI_API_KEY 也改走 Gemini。 */
export function resolveAiProvider(): AiProvider | null {
  const gemini = process.env.GEMINI_API_KEY?.trim() || "";
  if (gemini) return { kind: "gemini", key: gemini };
  const openai = process.env.OPENAI_API_KEY?.trim() || "";
  if (!openai) return null;
  if (openai.startsWith("AIza")) return { kind: "gemini", key: openai };
  return { kind: "openai", key: openai };
}

export function aiKeyConfigured(): boolean {
  return Boolean(resolveAiProvider());
}

function buildTagPrompt(people: TagPersonInput[]): string {
  const payload = people.map((person, index) => ({
    id: clean(person.id || String(index), 40),
    name: clean(person.name, 20),
    industry: clean(person.industry, 40),
    chain: clean(person.chain, 80),
    have: clean(person.have, 160),
    want: clean(person.want, 160),
  }));
  return [
    "你是 BNI 現場媒合助手。請把每位會員的資源描述整理成短標籤 JSON。",
    "只輸出 JSON 物件，不要 markdown。格式：",
    '{"people":[{"id":"...","offer":[],"want":[],"clients":[],"chains":[]}]}',
    "標籤用繁中短詞，例如：會計師、設計師、裝修、中小企業主、屋主、金融產業鏈。每類最多 6 個。",
    "輸入：",
    JSON.stringify(payload),
  ].join("\n");
}

function tagsFromAiRows(people: TagPersonInput[], rows: AiTagged[]): MatchTags[] {
  const byId = new Map<string, AiTagged>();
  for (const row of rows) {
    const id = clean(row.id, 40);
    if (id) byId.set(id, row);
  }
  return people.map((person, index) => {
    const id = clean(person.id || String(index), 40);
    const row = byId.get(id) || rows[index] || {};
    const fallback = tagPersonRules(person);
    return {
      offer: uniq(
        [...(Array.isArray(row.offer) ? row.offer : []), ...fallback.offer].flatMap((piece) =>
          canonicalize(piece),
        ),
      ),
      want: uniq(
        [...(Array.isArray(row.want) ? row.want : []), ...fallback.want].flatMap((piece) =>
          canonicalize(piece),
        ),
      ),
      clients: uniq(
        [...(Array.isArray(row.clients) ? row.clients : []), ...fallback.clients].flatMap((piece) =>
          canonicalize(piece),
        ),
      ),
      chains: uniq([...(Array.isArray(row.chains) ? row.chains : []), ...fallback.chains]),
      source: "ai" as const,
    };
  });
}

function parseAiPeopleJson(content: string): AiTagged[] {
  const parsed = JSON.parse(content) as { people?: AiTagged[] } | AiTagged[];
  return Array.isArray(parsed) ? parsed : Array.isArray(parsed.people) ? parsed.people : [];
}

async function callGemini(key: string, prompt: string): Promise<{ content?: string; error?: string }> {
  // gemini-2.0-flash 已於 2026-06-01 下線；預設用現行 Flash（見 Google models 文件）。
  const preferred = process.env.GEMINI_MATCH_MODEL?.trim() || "gemini-3.8-flash";
  const models = Array.from(
    new Set([
      preferred,
      "gemini-3.8-flash",
      "gemini-3.6-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-4-hydrogen",
    ]),
  );
  let lastError = "gemini_http_404";
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    });
    if (!res.ok) {
      lastError = `gemini_http_${res.status}:${model}`;
      if (res.status === 404) continue;
      return { error: lastError };
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const content = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
    if (!content) {
      lastError = `gemini_empty:${model}`;
      continue;
    }
    return { content };
  }
  return { error: lastError };
}

async function callOpenAi(key: string, prompt: string): Promise<{ content?: string; error?: string }> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MATCH_MODEL?.trim() || "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: '回傳格式：{"people":[{"id":"...","offer":[],"want":[],"clients":[],"chains":[]}]}',
        },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) return { error: `openai_http_${res.status}` };
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content || "";
  if (!content) return { error: "openai_empty" };
  return { content };
}

async function tagRosterWithAi(
  people: TagPersonInput[],
): Promise<{ tags: MatchTags[]; error?: string; provider?: string } | null> {
  const provider = resolveAiProvider();
  if (!provider || !people.length) return null;
  const prompt = buildTagPrompt(people);

  try {
    const result =
      provider.kind === "gemini"
        ? await callGemini(provider.key, prompt)
        : await callOpenAi(provider.key, prompt);
    if (result.error) return { tags: [], error: result.error, provider: provider.kind };
    const rows = parseAiPeopleJson(result.content || "");
    if (!rows.length) return { tags: [], error: `${provider.kind}_empty`, provider: provider.kind };
    return { tags: tagsFromAiRows(people, rows), provider: provider.kind };
  } catch {
    return { tags: [], error: `${provider.kind}_network_or_parse`, provider: provider.kind };
  }
}

function hasReusableAiTags(raw: unknown): MatchTags | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<MatchTags>;
  if (value.source !== "ai") return null;
  const offer = uniq(Array.isArray(value.offer) ? value.offer.map(String) : []);
  const want = uniq(Array.isArray(value.want) ? value.want.map(String) : []);
  const clients = uniq(Array.isArray(value.clients) ? value.clients.map(String) : []);
  const chains = uniq(Array.isArray(value.chains) ? value.chains.map(String) : []);
  if (!(offer.length || want.length || clients.length || chains.length)) return null;
  return { offer, want, clients, chains, source: "ai" };
}

export async function tagRoster(
  people: TagPersonInput[],
  options?: { preferAi?: boolean },
): Promise<{
  people: Array<TagPersonInput & { tags: MatchTags }>;
  source: "rules" | "ai";
  aiError?: string;
  aiProvider?: string;
  reusedAi: number;
  freshTagged: number;
}> {
  const preferAi = options?.preferAi !== false;
  const kept = people.map((person) => hasReusableAiTags(person.tags));
  const needIndexes = people.map((_, index) => index).filter((index) => !kept[index]);
  const needPeople = needIndexes.map((index) => {
    const { tags: _ignored, ...rest } = people[index];
    return rest;
  });

  let fresh: MatchTags[] | null = null;
  let aiError: string | undefined;
  let aiProvider: "gemini" | "openai" | undefined = resolveAiProvider()?.kind;
  if (preferAi && needPeople.length) {
    const ai = await tagRosterWithAi(needPeople);
    if (ai?.provider === "gemini" || ai?.provider === "openai") aiProvider = ai.provider;
    if (ai?.tags?.length) fresh = ai.tags;
    else aiError = ai?.error;
  }

  let freshCursor = 0;
  const taggedPeople = people.map((person, index) => {
    if (kept[index]) {
      const { tags: _ignored, ...rest } = person;
      return { ...rest, tags: kept[index] as MatchTags };
    }
    const fromAi = fresh?.[freshCursor++];
    const { tags: _ignored, ...rest } = person;
    return { ...rest, tags: fromAi || tagPersonRules(person) };
  });
  const allAi = taggedPeople.every((person) => person.tags.source === "ai");
  return {
    source: allAi ? ("ai" as const) : ("rules" as const),
    aiError: allAi ? undefined : aiError,
    aiProvider,
    reusedAi: kept.filter(Boolean).length,
    freshTagged: fresh?.length || 0,
    people: taggedPeople,
  };
}

/** 媒合用結構化標籤：先規則貼標，有 OPENAI_API_KEY 再用 AI 補強。 */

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

async function tagRosterWithAi(
  people: TagPersonInput[],
): Promise<{ tags: MatchTags[]; error?: string } | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key || !people.length) return null;
  const payload = people.map((person, index) => ({
    id: clean(person.id || String(index), 40),
    name: clean(person.name, 20),
    industry: clean(person.industry, 40),
    chain: clean(person.chain, 80),
    have: clean(person.have, 160),
    want: clean(person.want, 160),
  }));
  const prompt = [
    "你是 BNI 現場媒合助手。請把每位會員的資源描述整理成短標籤 JSON。",
    "只輸出 JSON 物件，不要 markdown。格式：",
    '{"people":[{"id":"...","offer":[],"want":[],"clients":[],"chains":[]}]}',
    "標籤用繁中短詞，例如：會計師、設計師、裝修、中小企業主、屋主、金融產業鏈。每類最多 6 個。",
    "輸入：",
    JSON.stringify(payload),
  ].join("\n");

  try {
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
    if (!res.ok) {
      // 不回傳 body／金鑰，只給主持端可讀的狀態碼。
      return { tags: [], error: `openai_http_${res.status}` };
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content || "";
    const parsed = JSON.parse(content) as { people?: AiTagged[] } | AiTagged[];
    const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.people) ? parsed.people : [];
    if (!rows.length) return { tags: [], error: "openai_empty" };
    const byId = new Map<string, AiTagged>();
    for (const row of rows) {
      const id = clean(row.id, 40);
      if (id) byId.set(id, row);
    }
    const tags = people.map((person, index) => {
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
    return { tags };
  } catch {
    return { tags: [], error: "openai_network_or_parse" };
  }
}

export async function tagRoster(
  people: TagPersonInput[],
  options?: { preferAi?: boolean },
): Promise<{
  people: Array<TagPersonInput & { tags: MatchTags }>;
  source: "rules" | "ai";
  aiError?: string;
}> {
  const preferAi = options?.preferAi !== false;
  const ai = preferAi ? await tagRosterWithAi(people) : null;
  const tags = ai?.tags?.length ? ai.tags : null;
  const source = tags ? ("ai" as const) : ("rules" as const);
  return {
    source,
    aiError: tags ? undefined : ai?.error,
    people: people.map((person, index) => ({
      ...person,
      tags: tags?.[index] || tagPersonRules(person),
    })),
  };
}

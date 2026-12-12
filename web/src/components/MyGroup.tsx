"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const CARD_KEY = "bni-match-card-v1";
const FEEDBACK_KEY = "bni-match-feedback-v1";
const GUEST_CHAPTER = "來賓";

type Mate = {
  name: string;
  industry: string;
  company: string;
  chain: string;
  chapter: string;
};

type Round = {
  group: number;
  why: string;
  leader: string;
  mates: Mate[];
};

type Card = {
  name: string;
  sessionId: string;
  memberToken: string;
  rounds: Round[];
};

type Flags = {
  giveNetwork: boolean;
  recvNetwork: boolean;
  giveBusiness: boolean;
  recvBusiness: boolean;
};

type FeedbackBag = Record<string, Record<string, Flags>>;

const EMPTY_FLAGS: Flags = {
  giveNetwork: false,
  recvNetwork: false,
  giveBusiness: false,
  recvBusiness: false,
};

function clean(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function loadCard(): Card | null {
  try {
    const raw = JSON.parse(localStorage.getItem(CARD_KEY) || "null") as unknown;
    if (!raw || typeof raw !== "object") return null;
    const record = raw as Record<string, unknown>;
    const name = clean(record.name);
    if (!name || !Array.isArray(record.rounds)) return null;
    const rounds = record.rounds.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const round = item as Record<string, unknown>;
      const group = Number(round.group);
      if (!Number.isInteger(group) || group < 1) return [];
      const mates = Array.isArray(round.mates)
        ? round.mates.flatMap((mate) => {
            if (!mate || typeof mate !== "object") return [];
            const row = mate as Record<string, unknown>;
            const mateName = clean(row.name);
            if (!mateName) return [];
            return [
              {
                name: mateName,
                industry: clean(row.industry),
                company: clean(row.company),
                chain: clean(row.chain),
                chapter: clean(row.chapter),
              },
            ];
          })
        : [];
      return [
        {
          group,
          why: clean(round.why),
          leader: clean(round.leader),
          mates,
        },
      ];
    });
    if (!rounds.length) return null;
    return {
      name,
      sessionId: clean(record.sessionId),
      memberToken: clean(record.memberToken),
      rounds,
    };
  } catch {
    return null;
  }
}

function feedbackKey(name: string, roundIndex: number) {
  return `${name}\u0001${roundIndex}`;
}

function loadFeedback(): FeedbackBag {
  try {
    const raw = JSON.parse(localStorage.getItem(FEEDBACK_KEY) || "null") as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return raw as FeedbackBag;
  } catch {
    return {};
  }
}

function roundFlags(bag: FeedbackBag, name: string, roundIndex: number) {
  const saved = bag[feedbackKey(name, roundIndex)];
  return saved && typeof saved === "object" ? saved : {};
}

function mateLine(mate: Mate) {
  const chapter = mate.chapter ? (mate.chapter === GUEST_CHAPTER ? GUEST_CHAPTER : `${mate.chapter}分會`) : "";
  return [chapter, mate.industry, mate.chain, mate.company].filter(Boolean).join(" · ");
}

function reportEntries(card: Card, bag: FeedbackBag) {
  const entries: Array<{
    round: number;
    mate: string;
    giveNetwork: boolean;
    recvNetwork: boolean;
    giveBusiness: boolean;
    recvBusiness: boolean;
  }> = [];
  card.rounds.forEach((round, index) => {
    const saved = roundFlags(bag, card.name, index);
    for (const mate of round.mates) {
      const row = saved[mate.name];
      if (!row || !(row.giveNetwork || row.recvNetwork || row.giveBusiness || row.recvBusiness)) continue;
      entries.push({
        round: index + 1,
        mate: mate.name,
        giveNetwork: Boolean(row.giveNetwork),
        recvNetwork: Boolean(row.recvNetwork),
        giveBusiness: Boolean(row.giveBusiness),
        recvBusiness: Boolean(row.recvBusiness),
      });
    }
  });
  return entries;
}

export function MyGroup() {
  const [card, setCard] = useState<Card | null>(null);
  const [roundIndex, setRoundIndex] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackBag>({});
  const [syncStatus, setSyncStatus] = useState("");
  const [ready, setReady] = useState(false);
  const syncTimer = useRef<number | null>(null);

  useEffect(() => {
    setCard(loadCard());
    setFeedback(loadFeedback());
    setReady(true);
    function onStorage(event: StorageEvent) {
      if (event.key === CARD_KEY) setCard(loadCard());
      if (event.key === FEEDBACK_KEY) setFeedback(loadFeedback());
    }
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      if (syncTimer.current) window.clearTimeout(syncTimer.current);
    };
  }, []);

  function scheduleSync(nextCard: Card, nextBag: FeedbackBag) {
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    if (!nextCard.sessionId || !nextCard.memberToken) {
      setSyncStatus(nextCard.sessionId ? "缺少個人同步憑證，請主持重新媒合後再掃結果碼" : "這張組別沒有同步場次，請主持重新媒合後再掃");
      return;
    }
    setSyncStatus("同步中…");
    syncTimer.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/match/sessions/${encodeURIComponent(nextCard.sessionId)}/feedback`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: nextCard.name,
            token: nextCard.memberToken,
            entries: reportEntries(nextCard, nextBag),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || "同步失敗");
        const hasEntries = reportEntries(nextCard, nextBag).length > 0;
        setSyncStatus(hasEntries ? "已自動同步給主持" : "已清除本輪勾選並同步");
      } catch (error) {
        setSyncStatus(error instanceof Error ? error.message : "同步失敗");
      }
    }, 450);
  }

  function toggleFlag(mateName: string, field: keyof Flags, checked: boolean) {
    if (!card) return;
    const key = feedbackKey(card.name, roundIndex);
    const saved = { ...roundFlags(feedback, card.name, roundIndex) };
    const row = { ...EMPTY_FLAGS, ...(saved[mateName] || {}) };
    row[field] = checked;
    if (row.giveNetwork || row.recvNetwork || row.giveBusiness || row.recvBusiness) saved[mateName] = row;
    else delete saved[mateName];
    const next = { ...feedback, [key]: saved };
    setFeedback(next);
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(next));
    scheduleSync(card, next);
  }

  function clearCard() {
    localStorage.removeItem(CARD_KEY);
    setCard(null);
  }

  if (!ready || !card) return null;
  const index = Math.min(roundIndex, card.rounds.length - 1);
  const round = card.rounds[index];
  const saved = roundFlags(feedback, card.name, index);
  const syncHint = !card.sessionId
    ? "這張組別沒有同步場次，請主持重新媒合後再掃"
    : card.memberToken
      ? "勾選後會自動同步"
      : "缺少個人同步憑證，請主持重新媒合後再掃結果碼";

  return (
    <section className="card my-group" aria-label="這支手機的組別">
      <p className="eyebrow">這支手機的組別</p>
      <p className="heading heading-sm" style={{ margin: "4px 0 0" }}>
        {card.name}
      </p>
      <p className="hint" style={{ marginBottom: 0 }}>
        第 {index + 1} 輪，共 {card.rounds.length} 輪
      </p>
      <p className="group-no">第 {round.group} 組</p>
      <p className="hint">走到第 {round.group} 桌</p>
      {round.leader ? (
        <p className="hint">
          {round.leader === card.name ? "這一輪你是組長，請帶大家自我介紹、交換需求。" : `組長：${round.leader}`}
        </p>
      ) : null}
      <p>{round.why || "這一輪先認識同組的人"}</p>
      <h2 className="heading heading-sm">同組</h2>
      <ul className="mate-list">
        {round.mates.length ? (
          round.mates.map((mate) => (
            <li key={mate.name}>
              <strong>
                {mate.name}
                {round.leader === mate.name ? " · 組長" : ""}
              </strong>
              {mateLine(mate) ? <span>{mateLine(mate)}</span> : null}
            </li>
          ))
        ) : (
          <li>這一輪沒有其他組員</li>
        )}
      </ul>
      {round.mates.length ? (
        <div>
          <h2 className="heading heading-sm">這一輪的引薦回饋</h2>
          <p className="hint">對同組的人勾選即可。勾選後會自動同步給主持。</p>
          {round.mates.map((mate) => {
            const row = saved[mate.name] || EMPTY_FLAGS;
            return (
              <div className="feedback-mate" key={`fb-${mate.name}`}>
                <strong>{mate.name}</strong>
                <div className="feedback-flags">
                  {(
                    [
                      ["giveNetwork", "我有提供人脈引薦"],
                      ["recvNetwork", "我有收到人脈引薦"],
                      ["giveBusiness", "我有提供商機引薦"],
                      ["recvBusiness", "我有收到商機引薦"],
                    ] as const
                  ).map(([field, label]) => (
                    <label className="check" key={field}>
                      <input
                        className="checkbox"
                        type="checkbox"
                        checked={Boolean(row[field])}
                        onChange={(event) => toggleFlag(mate.name, field, event.target.checked)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
          <p className="hint">{syncStatus || syncHint}</p>
        </div>
      ) : null}
      {card.rounds.length > 1 ? (
        <div className="actions round-switch" aria-label="輪次">
          {card.rounds.map((item, itemIndex) => (
            <button
              key={`round-${item.group}-${itemIndex}`}
              className={itemIndex === index ? "btn btn-primary btn-sm" : "btn btn-sm"}
              type="button"
              aria-pressed={itemIndex === index}
              onClick={() => setRoundIndex(itemIndex)}
            >
              第 {itemIndex + 1} 輪
            </button>
          ))}
        </div>
      ) : null}
      <div className="actions">
        <Link className="btn" href="/register">
          修改個人資料
        </Link>
        <button className="btn btn-quiet" type="button" onClick={clearCard}>
          這不是我的組別
        </button>
      </div>
    </section>
  );
}

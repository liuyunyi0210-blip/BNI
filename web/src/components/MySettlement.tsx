"use client";

import { useMemo, useState, type FormEvent } from "react";

const NOTES_KEY = "bni-match-harvest-notes-v1";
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
  rounds: Round[];
};

type Flags = {
  giveNetwork: number;
  recvNetwork: number;
  giveBusiness: number;
  recvBusiness: number;
  meet121: number;
};

type FeedbackBag = Record<string, Record<string, Flags>>;

const EMPTY: Flags = {
  giveNetwork: 0,
  recvNetwork: 0,
  giveBusiness: 0,
  recvBusiness: 0,
  meet121: 0,
};

function clean(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function feedbackKey(name: string, roundIndex: number) {
  return `${name}\u0001${roundIndex}`;
}

function readQty(value: unknown): number {
  if (value === true || value === "1") return 1;
  if (value === false || value === "" || value == null) return 0;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(99, n);
}

function readDegree(value: unknown): number {
  return Math.min(5, readQty(value));
}

function normalizeFlags(raw: unknown): Flags {
  if (!raw || typeof raw !== "object") return { ...EMPTY };
  const row = raw as Record<string, unknown>;
  return {
    giveNetwork: readQty(row.giveNetwork),
    recvNetwork: readQty(row.recvNetwork),
    giveBusiness: readQty(row.giveBusiness),
    recvBusiness: readQty(row.recvBusiness),
    meet121: readDegree(row.meet121),
  };
}

function notesStoreKey(owner: string, sessionId: string) {
  return `${owner}\u0001${sessionId || "local"}`;
}

function loadAllNotes(): Record<string, Record<string, string>> {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTES_KEY) || "null") as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return raw as Record<string, Record<string, string>>;
  } catch {
    return {};
  }
}

function loadNotes(owner: string, sessionId: string): Record<string, string> {
  const bag = loadAllNotes()[notesStoreKey(owner, sessionId)];
  if (!bag || typeof bag !== "object") return {};
  const out: Record<string, string> = {};
  for (const [name, note] of Object.entries(bag)) {
    const person = clean(name);
    const text = clean(note).slice(0, 500);
    if (person && text) out[person] = text;
  }
  return out;
}

function saveNotes(owner: string, sessionId: string, notes: Record<string, string>) {
  const all = loadAllNotes();
  const key = notesStoreKey(owner, sessionId);
  const next: Record<string, string> = {};
  for (const [name, note] of Object.entries(notes)) {
    const person = clean(name);
    const text = clean(note).slice(0, 500);
    if (person && text) next[person] = text;
  }
  if (Object.keys(next).length) all[key] = next;
  else delete all[key];
  localStorage.setItem(NOTES_KEY, JSON.stringify(all));
}

function mateLine(mate: Mate) {
  const chapter = mate.chapter ? (mate.chapter === GUEST_CHAPTER ? GUEST_CHAPTER : `${mate.chapter}分會`) : "";
  return [chapter, mate.industry, mate.chain, mate.company].filter(Boolean).join(" · ");
}

function sumFlags(a: Flags, b: Flags): Flags {
  return {
    giveNetwork: a.giveNetwork + b.giveNetwork,
    recvNetwork: a.recvNetwork + b.recvNetwork,
    giveBusiness: a.giveBusiness + b.giveBusiness,
    recvBusiness: a.recvBusiness + b.recvBusiness,
    meet121: Math.max(a.meet121, b.meet121),
  };
}

type PersonRow = {
  name: string;
  meta: string;
  fromRounds: number[];
  totals: Flags;
  extra: boolean;
};

type Props = {
  card: Card;
  feedback: FeedbackBag;
  eventTitle?: string;
  onBack: () => void;
};

export function MySettlement({ card, feedback, eventTitle, onBack }: Props) {
  const [notes, setNotes] = useState<Record<string, string>>(() => loadNotes(card.name, card.sessionId));
  const [draftName, setDraftName] = useState("");
  const [extraNames, setExtraNames] = useState<string[]>(() => {
    const known = new Set<string>();
    for (const round of card.rounds) {
      for (const mate of round.mates) known.add(mate.name);
    }
    return Object.keys(loadNotes(card.name, card.sessionId)).filter((name) => !known.has(name));
  });
  const [saveHint, setSaveHint] = useState("");

  const people = useMemo(() => {
    const map = new Map<string, PersonRow>();
    card.rounds.forEach((round, index) => {
      const saved = feedback[feedbackKey(card.name, index)] || {};
      for (const mate of round.mates) {
        const prev = map.get(mate.name);
        const flags = normalizeFlags(saved[mate.name]);
        if (prev) {
          prev.fromRounds.push(index + 1);
          prev.totals = sumFlags(prev.totals, flags);
          if (!prev.meta && mateLine(mate)) prev.meta = mateLine(mate);
        } else {
          map.set(mate.name, {
            name: mate.name,
            meta: mateLine(mate),
            fromRounds: [index + 1],
            totals: flags,
            extra: false,
          });
        }
      }
    });
    for (const name of extraNames) {
      if (map.has(name)) continue;
      map.set(name, {
        name,
        meta: "額外記錄",
        fromRounds: [],
        totals: { ...EMPTY },
        extra: true,
      });
    }
    // keep notes-only people that were already saved
    for (const name of Object.keys(notes)) {
      if (map.has(name)) continue;
      map.set(name, {
        name,
        meta: "額外記錄",
        fromRounds: [],
        totals: { ...EMPTY },
        extra: true,
      });
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
  }, [card, feedback, extraNames, notes]);

  const grand = people.reduce(
    (acc, row) => ({
      giveNetwork: acc.giveNetwork + row.totals.giveNetwork,
      recvNetwork: acc.recvNetwork + row.totals.recvNetwork,
      giveBusiness: acc.giveBusiness + row.totals.giveBusiness,
      recvBusiness: acc.recvBusiness + row.totals.recvBusiness,
      meet121: acc.meet121 + row.totals.meet121,
    }),
    { ...EMPTY },
  );

  function persist(next: Record<string, string>) {
    setNotes(next);
    saveNotes(card.name, card.sessionId, next);
    setSaveHint("已保存在這支手機");
  }

  function updateNote(person: string, value: string) {
    const text = value.slice(0, 500);
    const next = { ...notes };
    if (clean(text)) next[person] = text;
    else delete next[person];
    persist(next);
  }

  function addExtraPerson(event: FormEvent) {
    event.preventDefault();
    const name = clean(draftName).slice(0, 20);
    if (!name) {
      setSaveHint("請填要記錄的姓名");
      return;
    }
    if (name === card.name) {
      setSaveHint("不用記錄自己");
      return;
    }
    setExtraNames((prev) => (prev.includes(name) ? prev : [...prev, name]));
    setDraftName("");
    setSaveHint(notes[name] ? "已在名單裡" : "已加入，可在下方寫收穫筆記");
  }

  function removeExtra(person: string) {
    setExtraNames((prev) => prev.filter((name) => name !== person));
    if (notes[person]) {
      const next = { ...notes };
      delete next[person];
      persist(next);
    } else {
      setSaveHint("已移除額外名單");
    }
  }

  return (
    <section className="card my-group my-settlement" aria-label="我的結算">
      <p className="eyebrow">我的結算{eventTitle ? ` · ${eventTitle}` : ""}</p>
      <p className="heading heading-sm" style={{ margin: "4px 0 0" }}>
        {card.name}
      </p>
      <p className="hint">這是你自己的結算畫面。引薦數字來自各輪回填；收穫筆記只存在這支手機，不會送到主持。</p>

      <h2 className="heading heading-sm">本場引薦小計</h2>
      <ul className="settle-totals" aria-label="引薦小計">
        <li>
          <span>提供人脈</span>
          <strong>{grand.giveNetwork}</strong>
        </li>
        <li>
          <span>收到人脈</span>
          <strong>{grand.recvNetwork}</strong>
        </li>
        <li>
          <span>提供商機</span>
          <strong>{grand.giveBusiness}</strong>
        </li>
        <li>
          <span>收到商機</span>
          <strong>{grand.recvBusiness}</strong>
        </li>
        <li>
          <span>約121 程度加總</span>
          <strong>{grand.meet121}</strong>
        </li>
      </ul>

      <h2 className="heading heading-sm">名單與收穫筆記</h2>
      <p className="hint">同組過的人會自動出現。也可自行加名單，記下跟誰交換到什麼。</p>

      <form className="settle-add" onSubmit={addExtraPerson}>
        <label className="field">
          額外記錄對象
          <input
            className="input"
            value={draftName}
            maxLength={20}
            placeholder="姓名"
            onChange={(event) => setDraftName(event.target.value)}
          />
        </label>
        <button className="btn btn-sm" type="submit">
          加入名單
        </button>
      </form>

      {people.length ? (
        <div className="settle-people">
          {people.map((row) => (
            <article className="settle-person" key={row.name}>
              <div className="settle-person-head">
                <div>
                  <strong>{row.name}</strong>
                  {row.meta ? <span className="hint">{row.meta}</span> : null}
                  {row.fromRounds.length ? (
                    <span className="hint">同組：第 {row.fromRounds.join("、")} 輪</span>
                  ) : (
                    <span className="hint">自行加入</span>
                  )}
                </div>
                {row.extra ? (
                  <button className="btn btn-quiet btn-sm" type="button" onClick={() => removeExtra(row.name)}>
                    移除
                  </button>
                ) : null}
              </div>
              {!row.extra ? (
                <p className="settle-qty hint">
                  提供人脈 {row.totals.giveNetwork} · 收到人脈 {row.totals.recvNetwork} · 提供商機{" "}
                  {row.totals.giveBusiness} · 收到商機 {row.totals.recvBusiness}
                  {row.totals.meet121 > 0 ? ` · 約121 程度 ${row.totals.meet121}` : ""}
                </p>
              ) : null}
              <label className="field">
                收穫筆記
                <textarea
                  className="input settle-note"
                  rows={3}
                  maxLength={500}
                  placeholder="例如：對方可介紹會計師、約下週喝咖啡…"
                  value={notes[row.name] || ""}
                  onChange={(event) => updateNote(row.name, event.target.value)}
                />
              </label>
            </article>
          ))}
        </div>
      ) : (
        <p className="hint">目前還沒有可記錄的人。先完成各輪回填，或上方自行加入名單。</p>
      )}

      <p className="hint">{saveHint || "筆記會自動保存在這支手機。"}</p>
      <div className="actions">
        <button className="btn btn-primary" type="button" onClick={onBack}>
          回到組別
        </button>
      </div>
    </section>
  );
}

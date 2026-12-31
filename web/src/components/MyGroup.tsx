"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { MySettlement } from "./MySettlement";

import { chapterLabel } from "../lib/constants";
import { DEVICE_EDIT_TOKEN_KEY, writeDeviceEditToken } from "../lib/device-bind";

const CARD_KEY = "bni-match-card-v1";
const FEEDBACK_KEY = "bni-match-feedback-v1";
const DEVICE_KEY = DEVICE_EDIT_TOKEN_KEY;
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
  source: string;
  rounds: Round[];
};

type DeviceState = "unknown" | "missing" | "invalid" | "waiting" | "ready";

type Flags = {
  giveNetwork: number;
  recvNetwork: number;
  giveBusiness: number;
  recvBusiness: number;
  meet121: number;
};

type FeedbackBag = Record<string, Record<string, Flags>>;

const EMPTY_FLAGS: Flags = {
  giveNetwork: 0,
  recvNetwork: 0,
  giveBusiness: 0,
  recvBusiness: 0,
  meet121: 0,
};

const QTY_CHOICES = [0, 1, 2, 3, 4, 5] as const;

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
  if (!raw || typeof raw !== "object") return { ...EMPTY_FLAGS };
  const row = raw as Record<string, unknown>;
  return {
    giveNetwork: readQty(row.giveNetwork),
    recvNetwork: readQty(row.recvNetwork),
    giveBusiness: readQty(row.giveBusiness),
    recvBusiness: readQty(row.recvBusiness),
    meet121: readDegree(row.meet121),
  };
}

function hasQty(row: Flags) {
  return row.giveNetwork > 0 || row.giveBusiness > 0 || row.meet121 > 0;
}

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
      source: clean(record.source),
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
  if (!saved || typeof saved !== "object") return {} as Record<string, Flags>;
  const out: Record<string, Flags> = {};
  for (const [mate, row] of Object.entries(saved)) {
    out[mate] = normalizeFlags(row);
  }
  return out;
}

function deviceToken() {
  try {
    return localStorage.getItem(DEVICE_KEY) || "";
  } catch {
    return "";
  }
}

function mateLine(mate: Mate) {
  return [chapterLabel(mate.chapter), mate.industry, mate.chain, mate.company].filter(Boolean).join(" · ");
}

function matePrimary(mate: Mate) {
  return [chapterLabel(mate.chapter), mate.industry].filter(Boolean).join(" · ");
}

function mateSecondary(mate: Mate) {
  return [mate.chain, mate.company].filter(Boolean).join(" · ");
}

function reportEntries(card: Card, bag: FeedbackBag) {
  const entries: Array<{
    round: number;
    mate: string;
    giveNetwork: number;
    recvNetwork: number;
    giveBusiness: number;
    recvBusiness: number;
    meet121: number;
  }> = [];
  card.rounds.forEach((round, index) => {
    const saved = roundFlags(bag, card.name, index);
    for (const mate of round.mates) {
      const row = normalizeFlags(saved[mate.name]);
      if (!hasQty(row)) continue;
      entries.push({
        round: index + 1,
        mate: mate.name,
        giveNetwork: row.giveNetwork,
        recvNetwork: 0,
        giveBusiness: row.giveBusiness,
        recvBusiness: 0,
        meet121: row.meet121,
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
  const [deviceState, setDeviceState] = useState<DeviceState>("unknown");
  const [waitingName, setWaitingName] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [panel, setPanel] = useState<"group" | "settlement">("group");
  const [bindName, setBindName] = useState("");
  const [bindCode, setBindCode] = useState("");
  const [bindBusy, setBindBusy] = useState(false);
  const [bindError, setBindError] = useState("");
  const [sharedBind, setSharedBind] = useState(false);
  const syncTimer = useRef<number | null>(null);
  const pullGroupRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    setCard(loadCard());
    setFeedback(loadFeedback());
    setReady(true);
    let stopped = false;

    fetch("/api/match/bind", { credentials: "same-origin" })
      .then((res) => res.json().catch(() => ({})))
      .then((data: { sharedBind?: boolean }) => {
        if (!stopped) setSharedBind(Boolean(data.sharedBind));
      })
      .catch(() => {
        if (!stopped) setSharedBind(false);
      });

    async function pullGroup() {
      if (document.visibilityState === "hidden") return;
      const token = deviceToken();
      if (!token) {
        if (!stopped) setDeviceState("missing");
        return;
      }
      try {
        const res = await fetch("/api/match/mine", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ editToken: token }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          waiting?: boolean;
          name?: string;
          sessionId?: string;
          rounds?: Round[];
          eventTitle?: string;
        };
        if (stopped) return;
        if (res.status === 401) {
          setDeviceState("invalid");
          setWaitingName("");
          setEventTitle("");
          return;
        }
        if (!res.ok) return;
        setEventTitle(clean(data.eventTitle));
        if (data.waiting || !data.sessionId || !Array.isArray(data.rounds) || !data.rounds.length) {
          setDeviceState("waiting");
          setWaitingName(clean(data.name));
          const existing = loadCard();
          if (existing?.source === "device") {
            localStorage.removeItem(CARD_KEY);
            setCard(null);
          }
          return;
        }
        const existing = loadCard();
        const next: Card = {
          name: clean(data.name),
          sessionId: clean(data.sessionId),
          memberToken:
            existing && existing.name === clean(data.name) && existing.sessionId === clean(data.sessionId)
              ? existing.memberToken
              : "",
          source: "device",
          rounds: data.rounds,
        };
        localStorage.setItem(CARD_KEY, JSON.stringify(next));
        const parsed = loadCard();
        if (!parsed) return;
        setCard(parsed);
        setDeviceState("ready");
        setWaitingName("");
        setBindError("");
      } catch {
        /* 下一輪再試 */
      }
    }

    pullGroupRef.current = pullGroup;
    void pullGroup();
    const poll = window.setInterval(() => {
      void pullGroup();
    }, 8000);
    function onStorage(event: StorageEvent) {
      if (event.key === CARD_KEY) setCard(loadCard());
      if (event.key === FEEDBACK_KEY) setFeedback(loadFeedback());
      if (event.key === DEVICE_KEY) void pullGroup();
    }
    function onVisible() {
      if (document.visibilityState === "visible") void pullGroup();
    }
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      pullGroupRef.current = null;
      window.clearInterval(poll);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
      if (syncTimer.current) window.clearTimeout(syncTimer.current);
    };
  }, []);

  async function bindByName(event: FormEvent) {
    event.preventDefault();
    const name = clean(bindName);
    const code = clean(bindCode).replace(/\s+/g, "");
    if (!name) {
      setBindError("請輸入姓名");
      return;
    }
    if (!code) {
      setBindError("請輸入主辦提供的綁定碼");
      return;
    }
    setBindBusy(true);
    setBindError("");
    try {
      const res = await fetch("/api/match/bind", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, bindCode: code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        editToken?: string;
        name?: string;
      };
      if (!res.ok || !data.editToken) {
        setBindError(data.error || "綁定失敗，請稍後再試");
        return;
      }
      writeDeviceEditToken(data.editToken);
      setWaitingName(clean(data.name) || name);
      setBindName("");
      setBindCode("");
      await pullGroupRef.current?.();
    } catch {
      setBindError("網路異常，請稍後再試");
    } finally {
      setBindBusy(false);
    }
  }

  function bindPanel(title: string, hint: string) {
    return (
      <section className="card my-group" aria-label="這支手機的組別">
        <p className="eyebrow">現場綁定 · 這支手機</p>
        <p className="heading heading-sm" style={{ margin: "4px 0 0" }}>
          {title}
        </p>
        <p className="hint">{hint}</p>
        <form className="stack" onSubmit={bindByName} style={{ marginTop: 12, display: "grid", gap: 10 }}>
          <label className="field">
            <span className="hint">名單上的姓名</span>
            <input
              name="bindName"
              autoComplete="name"
              inputMode="text"
              value={bindName}
              disabled={bindBusy}
              onChange={(e) => {
                setBindName(e.target.value);
                if (bindError) setBindError("");
              }}
              placeholder="例如：王小明"
              required
            />
          </label>
          <label className="field">
            <span className="hint">
              {sharedBind ? "主辦現場綁定碼" : "你的專屬綁定碼（報到後主辦提供）"}
            </span>
            <input
              name="bindCode"
              autoComplete="one-time-code"
              inputMode="text"
              value={bindCode}
              disabled={bindBusy}
              onChange={(e) => {
                setBindCode(sharedBind ? e.target.value : e.target.value.toUpperCase());
                if (bindError) setBindError("");
              }}
              placeholder={sharedBind ? "主辦提供的綁定碼" : "例如：A3K9MP"}
              required
            />
          </label>
          {bindError ? <p className="hint" role="alert">{bindError}</p> : null}
          <div className="actions">
            <button className="btn btn-primary" type="submit" disabled={bindBusy}>
              {bindBusy ? "綁定中…" : "綁定並看組別"}
            </button>
            <Link className="btn" href="/register">
              改填完整登錄
            </Link>
          </div>
        </form>
      </section>
    );
  }

  function scheduleSync(nextCard: Card, nextBag: FeedbackBag) {
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    const device = deviceToken();
    if (!nextCard.sessionId) {
      setSyncStatus("這張組別沒有同步場次，請主持重新媒合");
      return;
    }
    if (!device && !nextCard.memberToken) {
      setSyncStatus("請用這支手機先送出媒合資料，填寫後才會同步給主持");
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
            token: device ? undefined : nextCard.memberToken,
            deviceToken: device || undefined,
            entries: reportEntries(nextCard, nextBag),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error || "同步失敗");
        const hasEntries = reportEntries(nextCard, nextBag).length > 0;
        setSyncStatus(hasEntries ? "已自動同步給主持" : "已清除本輪數量並同步");
      } catch (error) {
        setSyncStatus(error instanceof Error ? error.message : "同步失敗");
      }
    }, 450);
  }

  function setQty(mateName: string, field: keyof Flags, raw: number) {
    if (!card) return;
    const key = feedbackKey(card.name, roundIndex);
    const saved = { ...roundFlags(feedback, card.name, roundIndex) };
    const row = { ...EMPTY_FLAGS, ...(saved[mateName] || {}) };
    row[field] = field === "meet121" ? readDegree(raw) : readQty(raw);
    row.recvNetwork = 0;
    row.recvBusiness = 0;
    if (hasQty(row)) saved[mateName] = row;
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

  if (!ready) return null;
  if (!card && deviceState === "waiting") {
    return (
      <section className="card my-group" aria-label="這支手機的組別">
        <p className="eyebrow">這支手機的組別</p>
        <p className="heading heading-sm" style={{ margin: "4px 0 0" }}>
          {waitingName || "已登錄"}
        </p>
        <p className="hint">
          {eventTitle ? `已自動帶入「${eventTitle}」。` : "已自動帶入目前場次。"}
          這支手機就是憑證。主持完成媒合後，組別會顯示在這裡，不必掃條碼、也不必選場次。
        </p>
      </section>
    );
  }
  if (!card && deviceState === "invalid") {
    return bindPanel(
      "憑證已失效",
      sharedBind
        ? "請先請主辦現場報到。再輸入名單上的姓名，以及主辦現場唸的綁定碼，重新綁定這支手機後就能看組別、回填人脈。綁定後原裝置上的憑證會失效。"
        : "輸入名單上的姓名，以及主辦在報到後給你的專屬綁定碼，重新綁定這支手機後就能看組別、回填人脈。綁定後原裝置上的憑證會失效。",
    );
  }
  if (!card && (deviceState === "missing" || deviceState === "unknown")) {
    return bindPanel(
      "輸入姓名與綁定碼",
      sharedBind
        ? "請先請主辦現場報到。不必先在這支手機填完整登錄。輸入自己的姓名，再加上主辦現場唸的那一組綁定碼，即可綁定並看組別、回填人脈。"
        : "不必先在這支手機填完整登錄。輸入自己的姓名與主辦發給你的專屬綁定碼，即可綁定並看組別、回填人脈。",
    );
  }
  if (!card) return null;
  if (panel === "settlement") {
    return (
      <MySettlement
        card={card}
        feedback={feedback}
        eventTitle={eventTitle}
        onBack={() => setPanel("group")}
      />
    );
  }
  const index = Math.min(roundIndex, card.rounds.length - 1);
  const round = card.rounds[index];
  const saved = roundFlags(feedback, card.name, index);
  const hasDevice = Boolean(deviceToken());
  const syncHint = hasDevice
    ? "點選數量後會用這支手機自動同步給主持"
    : !card.sessionId
      ? "這張組別沒有同步場次，請主持重新媒合"
      : card.memberToken
        ? "點選數量後會自動同步"
        : "請用這支手機先送出媒合資料，點選後才會同步給主持";

  const isLeader = Boolean(round.leader && round.leader === card.name);

  return (
    <section className="card my-group" aria-label="這支手機的組別">
      <header className="group-head">
        <p className="eyebrow">這支手機的組別{eventTitle ? ` · ${eventTitle}` : ""}</p>
        <div className="group-head-row">
          <p className="heading heading-sm group-member-name">{card.name}</p>
          <span className="badge badge-outline">{`第 ${index + 1}/${card.rounds.length} 輪`}</span>
        </div>
      </header>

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

      <div className="group-ticket">
        {round.group > 0 ? (
          <>
            <p className="group-no">第 {round.group} 組</p>
            <p className="group-table">走到第 {round.group} 桌</p>
          </>
        ) : (
          <>
            <p className="group-no">本輪未編入</p>
            <p className="group-table">請從下一輪開始入組</p>
          </>
        )}
        {round.leader ? (
          <p className={`group-leader${isLeader ? " is-me" : ""}`}>
            {isLeader ? "這一輪你是組長，請帶大家自我介紹、交換需求。" : `組長：${round.leader}`}
          </p>
        ) : null}
        <p className="group-why">{round.why || "這一輪先認識同組的人"}</p>
      </div>

      <div className="group-section">
        <div className="group-section-head">
          <h2 className="heading heading-sm">同組</h2>
          <span className="hint">{round.mates.length ? `${round.mates.length} 人` : "無人"}</span>
        </div>
        <ul className="mate-list">
          {round.mates.length ? (
            round.mates.map((mate) => {
              const primary = matePrimary(mate);
              const secondary = mateSecondary(mate);
              return (
                <li key={mate.name} className={round.leader === mate.name ? "is-leader" : undefined}>
                  <span className="avatar" aria-hidden="true">
                    {mate.name.slice(0, 1)}
                  </span>
                  <div className="mate-body">
                    <div className="mate-name-row">
                      <strong>{mate.name}</strong>
                      {round.leader === mate.name ? <span className="badge">組長</span> : null}
                    </div>
                    {primary ? <span className="mate-meta">{primary}</span> : null}
                    {secondary ? <span className="mate-meta mate-meta-soft">{secondary}</span> : null}
                    {!primary && !secondary && mateLine(mate) ? (
                      <span className="mate-meta">{mateLine(mate)}</span>
                    ) : null}
                  </div>
                </li>
              );
            })
          ) : (
            <li className="mate-empty">這一輪沒有其他組員</li>
          )}
        </ul>
      </div>

      {round.mates.length ? (
        <div className="group-section feedback-block">
          <div className="group-section-head">
            <h2 className="heading heading-sm">這一輪的引薦回饋</h2>
          </div>
          <p className="hint">
            引薦請點人數（0–5 人）；約 121 請點程度（0–5 分）。沒有就點 0；點完會用這支手機自動同步給主持。
          </p>
          <div className="feedback-list">
            {round.mates.map((mate) => {
              const row = saved[mate.name] || EMPTY_FLAGS;
              return (
                <div className="feedback-mate" key={`fb-${mate.name}`}>
                  <div className="feedback-mate-head">
                    <span className="avatar avatar-sm" aria-hidden="true">
                      {mate.name.slice(0, 1)}
                    </span>
                    <strong>{mate.name}</strong>
                  </div>
                  <div className="feedback-flags">
                    {(
                      [
                        ["meet121", "我要跟這個人約121", "程度"],
                        ["giveNetwork", "我有提供人脈引薦", "人數"],
                        ["giveBusiness", "我有提供成交引薦", "人數"],
                      ] as const
                    ).map(([field, label, unit]) => (
                      <div className="feedback-qty" key={field}>
                        <div className="feedback-qty-label">
                          <span>{label}</span>
                          <span className="qty-unit-tag">{unit}</span>
                        </div>
                        <div className="qty-picks" role="group" aria-label={`${mate.name} ${label}${unit}`}>
                          {QTY_CHOICES.map((qty) => {
                            const selected = row[field] === qty;
                            return (
                              <button
                                key={qty}
                                className={selected ? "btn btn-primary btn-sm" : "btn btn-sm"}
                                type="button"
                                aria-pressed={selected}
                                aria-label={`${qty} ${unit}`}
                                onClick={() => setQty(mate.name, field, qty)}
                              >
                                {qty}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className={`hint sync-status${syncStatus.includes("同步") || syncStatus.includes("已") ? " is-ok" : ""}`}>
            {syncStatus || syncHint}
          </p>
        </div>
      ) : null}

      <div className="actions group-actions">
        <button className="btn btn-primary" type="button" onClick={() => setPanel("settlement")}>
          我的結算
        </button>
        <Link className="btn" href="/register">
          修改個人資料
        </Link>
        {card.source === "device" ? null : (
          <button className="btn btn-quiet" type="button" onClick={clearCard}>
            這不是我的組別
          </button>
        )}
      </div>
    </section>
  );
}

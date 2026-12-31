"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Person = {
  id: number;
  name: string;
  chapter: string;
  company: string;
  role: string;
  registered: boolean;
  checked_in: boolean;
  notes: string;
};

type OpenEvent = {
  id: number;
  title: string;
  eventDate: string;
  bindCode?: string | null;
};

function personKey(person: Pick<Person, "name" | "chapter">) {
  return `${person.name}\n${person.chapter}`;
}

export function HostCheckinPanel() {
  const [people, setPeople] = useState<Person[]>([]);
  const [event, setEvent] = useState<OpenEvent | null>(null);
  const [q, setQ] = useState("");
  const [includeUnregistered, setIncludeUnregistered] = useState(false);
  const [view, setView] = useState<"all" | "waiting" | "in">("all");
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [bindCodes, setBindCodes] = useState<Record<string, string>>({});
  const sharedBind = event?.eventDate === "2027-01-06";

  const loadBindCodes = useCallback(async () => {
    const res = await fetch("/api/match/person-bind-codes", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return;
    const map: Record<string, string> = {};
    const people = Array.isArray(data.people) ? data.people : [];
    for (const row of people) {
      if (!row || typeof row.name !== "string" || typeof row.bindCode !== "string") continue;
      const chapter = typeof row.chapter === "string" ? row.chapter : "";
      map[`${row.name}\n${chapter}`] = row.bindCode;
    }
    setBindCodes(map);
  }, []);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ admin: "1" });
    if (!includeUnregistered) params.set("registered", "1");
    const [membersRes, eventsRes] = await Promise.all([
      fetch(`/api/members?${params.toString()}`, { credentials: "same-origin" }),
      fetch("/api/match/events", { credentials: "same-origin" }),
    ]);
    const membersData = await membersRes.json().catch(() => ({}));
    if (!membersRes.ok) {
      throw new Error(
        membersData.error ||
          (membersRes.status === 401 || membersRes.status === 403 ? "請先主辦登入" : "讀取名單失敗"),
      );
    }
    setPeople(Array.isArray(membersData.members) ? membersData.members : []);
    const eventsData = await eventsRes.json().catch(() => ({}));
    if (eventsRes.ok) setEvent(eventsData.open || null);
    await loadBindCodes();
  }, [includeUnregistered, loadBindCodes]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  const registeredCount = people.filter((person) => person.registered).length;
  const checkedCount = people.filter((person) => person.checked_in).length;

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    return people
      .filter((person) => {
        if (view === "waiting" && person.checked_in) return false;
        if (view === "in" && !person.checked_in) return false;
        if (!query) return true;
        return [person.name, person.chapter, person.company, person.role]
          .join(" ")
          .toLowerCase()
          .includes(query);
      })
      .slice()
      .sort((a, b) => {
        if (a.checked_in !== b.checked_in) return a.checked_in ? 1 : -1;
        return a.chapter.localeCompare(b.chapter, "zh-Hant") || a.name.localeCompare(b.name, "zh-Hant");
      });
  }, [people, q, view]);

  async function toggle(person: Person, checkedIn: boolean) {
    const key = personKey(person);
    setBusyKey(key);
    setError("");
    setPeople((prev) =>
      prev.map((row) => (personKey(row) === key ? { ...row, checked_in: checkedIn } : row)),
    );
    try {
      const res = await fetch("/api/match/checkins", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: person.name,
          chapter: person.chapter,
          checkedIn,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPeople((prev) =>
          prev.map((row) => (personKey(row) === key ? { ...row, checked_in: person.checked_in } : row)),
        );
        setError(data.error || "報到沒有寫入");
        return;
      }
      if (data.event) {
        setEvent((prev) => ({
          ...data.event,
          bindCode:
            typeof data.event.bindCode === "string" || data.event.bindCode === null
              ? data.event.bindCode
              : prev?.bindCode,
        }));
      }
      if (checkedIn && typeof data.personalBindCode === "string" && data.personalBindCode) {
        setBindCodes((prev) => ({ ...prev, [key]: data.personalBindCode }));
      }
      if (!checkedIn) {
        setBindCodes((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
      void loadBindCodes();
    } catch {
      setPeople((prev) =>
        prev.map((row) => (personKey(row) === key ? { ...row, checked_in: person.checked_in } : row)),
      );
      setError("報到沒有寫入");
    } finally {
      setBusyKey("");
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">現場</p>
      <h2 className="heading heading-sm">現場報到</h2>
      <p className="hint">
        {sharedBind
          ? "網路預先填寫是「已報名」，人到現場才在這裡勾「報到」。本場用全場共用綁定碼；報到後才能用「姓名＋這組碼」綁定看組別。請口頭告知已報到的人。媒合只會帶已報到的人。"
          : "網路預先填寫是「已報名」，人到現場才在這裡勾「報到」。勾選後會產生該人的專屬綁定碼，請口頭告知本人，讓他們在首頁用手機綁定看組別。媒合只會帶已報到的人。"}
        {event ? (
          <>
            {" "}
            目前場次：<strong>{event.title}</strong>（{event.eventDate}）。
          </>
        ) : (
          " 目前沒有開啟中的場次，請先到媒合設定開啟場次。"
        )}
      </p>
      {sharedBind ? (
        <p className="heading heading-sm" style={{ margin: "8px 0 0", letterSpacing: "0.12em" }}>
          全場綁定碼 {event?.bindCode || "尚未設定"}
        </p>
      ) : null}
      {error ? <p className="alert alert-danger">{error}</p> : null}
      <p className="meta">
        {includeUnregistered ? `名單 ${people.length} 人` : `已報名 ${registeredCount} 人`}
        {" · "}已報到 {checkedCount} 人
      </p>
      <div className="actions" style={{ margin: "12px 0" }}>
        <label className="field" style={{ margin: 0, minWidth: 220, flex: "1 1 220px" }}>
          搜尋
          <input
            className="input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="姓名、分會或公司"
          />
        </label>
        <div className="segmented" role="group" aria-label="報到篩選">
          {(
            [
              ["all", "全部"],
              ["waiting", "尚未報到"],
              ["in", "已報到"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className="segmented-item"
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="check">
          <input
            className="checkbox"
            type="checkbox"
            checked={includeUnregistered}
            onChange={(e) => setIncludeUnregistered(e.target.checked)}
          />
          也顯示未網路報名
        </label>
      </div>
      {shown.length ? (
        <ul className="checkin-list">
          {shown.map((person) => {
            const key = personKey(person);
            return (
              <li key={person.id}>
                <label className={`checkin-person${person.checked_in ? " is-in" : ""}`}>
                  <input
                    className="checkbox"
                    type="checkbox"
                    checked={person.checked_in}
                    disabled={busyKey === key || !event}
                    onChange={(e) => toggle(person, e.target.checked)}
                  />
                  <span className="checkin-who">
                    <strong>{person.name}</strong>
                    <span className="meta">
                      {[person.chapter, person.role, person.company].filter(Boolean).join(" · ") || "未填公司"}
                      {person.notes === "待審" ? " · 待審" : ""}
                    </span>
                  </span>
                  {person.registered ? <span className="badge badge-outline">已報名</span> : <span className="badge">未報名</span>}
                  {person.checked_in ? <span className="badge badge-success">已報到</span> : <span className="badge">未報到</span>}
                  {!sharedBind && person.checked_in && bindCodes[key] ? (
                    <span className="badge badge-outline" style={{ fontFamily: "ui-monospace, monospace", letterSpacing: "0.08em" }}>
                      綁定碼 {bindCodes[key]}
                    </span>
                  ) : null}
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hint">這個篩選底下沒有人。</p>
      )}
    </section>
  );
}

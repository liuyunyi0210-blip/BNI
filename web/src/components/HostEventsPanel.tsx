"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type MatchEvent = {
  id: number;
  title: string;
  eventDate: string;
  status: "open" | "closed";
  createdAt: string;
  closedAt: string | null;
};

type BindToken = { name: string; code: string };

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function HostEventsPanel() {
  const [open, setOpen] = useState<MatchEvent | null>(null);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [tokens, setTokens] = useState<BindToken[]>([]);
  const [eventDate, setEventDate] = useState(todayIso);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [codeBusy, setCodeBusy] = useState(false);

  const loadTokens = useCallback(async () => {
    const res = await fetch("/api/match/bind-code", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setTokens([]);
      return;
    }
    setTokens(Array.isArray(data.tokens) ? (data.tokens as BindToken[]) : []);
  }, []);

  const load = useCallback(async () => {
    const res = await fetch("/api/match/events", { credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || (res.status === 401 || res.status === 403 ? "請先主辦登入" : "讀取場次失敗"));
    }
    setOpen((data.open as MatchEvent | null) || null);
    setEvents(Array.isArray(data.events) ? (data.events as MatchEvent[]) : []);
    await loadTokens();
  }, [loadTokens]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function onOpen(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch("/api/match/events", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventDate,
          title: title.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "無法開啟場次");
      setStatus(`已開啟「${data.event?.title || "新場次"}」。請先現場報到，再產生每人綁定碼。`);
      setTitle("");
      setTokens([]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "無法開啟場次");
    } finally {
      setBusy(false);
    }
  }

  async function rotateBindCodes() {
    setCodeBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch("/api/match/bind-code", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "無法產生綁定碼");
      const next = Array.isArray(data.tokens) ? (data.tokens as BindToken[]) : [];
      setTokens(next);
      setStatus(`已為 ${next.length} 位已報到的人更新綁定碼。請把「姓名對應的碼」告訴本人。`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "無法產生綁定碼");
    } finally {
      setCodeBusy(false);
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">場次管理</p>
      <h2 className="heading heading-sm">目前開啟的場次</h2>
      <p className="hint">
        這次是 12 月 13 日場次。會員不用選場次，前台會自動帶入目前開啟的這一場。之後要辦下一場，再從這裡開啟新場次。
      </p>
      {status ? <p className="alert alert-success">{status}</p> : null}
      {error ? <p className="alert alert-danger">{error}</p> : null}
      {open ? (
        <div style={{ display: "grid", gap: 10 }}>
          <p>
            <strong>{open.title}</strong>
            <span className="meta"> · {open.eventDate} · 開啟中</span>
          </p>
          <p className="hint" style={{ margin: 0 }}>
            每人綁定碼：先完成現場報到，再產生。前台需輸入「自己的姓名＋自己的碼」才能綁定手機。
          </p>
          <div className="actions">
            <button className="btn" type="button" disabled={busy || codeBusy} onClick={rotateBindCodes}>
              {codeBusy ? "產生中…" : tokens.length ? "更新每人綁定碼" : "產生每人綁定碼"}
            </button>
            <a className="btn" href="/host/checkin">
              去現場報到
            </a>
          </div>
          {tokens.length ? (
            <ul className="mate-list" aria-label="每人綁定碼">
              {tokens.map((item) => (
                <li key={`${item.name}-${item.code}`}>
                  <strong>{item.name}</strong>
                  <span style={{ letterSpacing: "0.08em" }}>{item.code}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">尚未產生綁定碼。</p>
          )}
        </div>
      ) : (
        <p className="hint">目前沒有開啟中的場次。</p>
      )}
      <form className="form grid two" onSubmit={onOpen}>
        <label className="field">
          新場次日期
          <input
            className="input"
            type="date"
            required
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
          />
        </label>
        <label className="field">
          名稱（可留空）
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：1月10日場次"
          />
        </label>
        <div className="actions" style={{ gridColumn: "1 / -1" }}>
          <button className="btn" type="submit" disabled={busy || codeBusy}>
            {busy ? "開啟中…" : "開啟新場次"}
          </button>
        </div>
      </form>
      {events.length > 1 ? (
        <div style={{ marginTop: 12 }}>
          <p className="hint">近期場次</p>
          <ul className="mate-list">
            {events.slice(0, 6).map((item) => (
              <li key={item.id}>
                <strong>
                  {item.title}
                  {item.status === "open" ? " · 開啟中" : ""}
                </strong>
                <span>{item.eventDate}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

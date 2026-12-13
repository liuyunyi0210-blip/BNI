"use client";

import { useMemo, useState } from "react";

type Member = {
  id: number;
  name: string;
  chapter: string;
  role: string;
  company: string;
  industry: string;
  chain: string;
  have: string;
  want: string;
};

const MATCH_MODES = [
  { id: "resource", label: "最近資源媒合" },
  { id: "chain", label: "產業鏈機會" },
  { id: "clients", label: "同客群" },
] as const;

type MatchMode = (typeof MATCH_MODES)[number]["id"];

function defaultModes(rounds: number): MatchMode[] {
  const defaults: MatchMode[] = ["resource", "chain", "clients"];
  return Array.from({ length: Math.max(1, rounds) }, (_, index) => defaults[index % defaults.length]);
}

export function HostMatchPanel() {
  const [groupSize, setGroupSize] = useState(4);
  const [rounds, setRounds] = useState(3);
  const [modes, setModes] = useState<MatchMode[]>(() => defaultModes(3));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);

  const modeRows = useMemo(() => {
    const next = defaultModes(rounds).map((fallback, index) => modes[index] || fallback);
    return next;
  }, [modes, rounds]);

  function updateRounds(value: number) {
    const nextRounds = value || 3;
    setRounds(nextRounds);
    setModes((prev) => defaultModes(nextRounds).map((fallback, index) => prev[index] || fallback));
  }

  function updateMode(index: number, value: MatchMode) {
    setModes((prev) => {
      const next = defaultModes(rounds).map((fallback, i) => prev[i] || fallback);
      next[index] = value;
      return next;
    });
  }

  async function loadRosterAndOpen() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch("/api/members?admin=1&checked_in=1", { credentials: "same-origin" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (res.status === 401 ? "請先主辦登入" : "讀取名單失敗"));
        return;
      }
      const members = (data.members || []) as Member[];
      if (members.length < 2) {
        setError("已報到的人還不到兩位，無法媒合。請先到現場報到勾選到場的人。");
        return;
      }
      const roster = members.map((m) => ({
        id: "db" + m.id,
        name: m.name,
        company: m.company || "",
        industry: m.industry || "",
        chain: m.chain || "",
        chapter: m.chapter || "",
        role: m.role || "",
        have: m.have || "",
        want: m.want || "",
      }));
      const chapterRoster = members.map((m) => [
        m.name,
        m.company || "",
        m.industry || "",
        m.have || "",
        m.chapter || "",
      ]);
      localStorage.setItem("bni-match-roster-v1", JSON.stringify(roster));
      localStorage.setItem("bni-match-chapter-v1", JSON.stringify(chapterRoster));
      // 保留本機既有分組：名單有增減時，可在媒合台選「保留第1輪，調整後續」。
      let keptPlan = false;
      try {
        keptPlan = Boolean(localStorage.getItem("bni-match-plan-v1"));
      } catch {
        keptPlan = false;
      }
      localStorage.setItem(
        "bni-match-host-settings-v1",
        JSON.stringify({ groupSize, rounds, modes: modeRows, at: Date.now() }),
      );
      setStatus(
        keptPlan
          ? `已更新 ${roster.length} 位已報到名單（保留既有分組）。若有增減，請在媒合台按「保留第1輪，調整後續」。`
          : `已帶入 ${roster.length} 位已報到的人，正在打開媒合台…`,
      );
      window.location.href = `/match/match.html#host`;
    } catch {
      setError("無法載入名單");
    } finally {
      setBusy(false);
    }
  }

  async function clearCurrentResults() {
    if (
      !window.confirm(
        "確定清除目前開啟場次的全部媒合結果與引薦回饋？前台手機組別會回到等待媒合，場次本身不會關閉。",
      )
    ) {
      return;
    }
    setClearBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch("/api/match/sessions/clear", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        eventTitle?: string;
        deletedSessions?: number;
      };
      if (!res.ok) {
        setError(data.error || (res.status === 401 || res.status === 403 ? "請先主辦登入" : "清除失敗"));
        return;
      }
      try {
        localStorage.removeItem("bni-match-plan-v1");
      } catch {
        /* ignore */
      }
      const count = Number(data.deletedSessions || 0);
      const title = data.eventTitle ? `「${data.eventTitle}」` : "目前場次";
      setStatus(
        count > 0
          ? `已清除 ${title} 的 ${count} 場媒合結果；前台會回到等待媒合。`
          : `${title} 目前沒有媒合結果可清除。`,
      );
    } catch {
      setError("清除時發生錯誤");
    } finally {
      setClearBusy(false);
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">媒合設定</p>
      <h2 className="heading heading-sm">現場分組</h2>
      <p className="hint">
        會寫進目前開啟的場次。只會把這一場已報到的人帶進媒合；網路預先填寫的已報名，還要在現場報到勾過才算到。每輪可選資源媒合／產業鏈／同客群。開始媒合後，會員用登錄資料的那支手機打開前台，就會看到自己的組別。若名單中途增減，可在媒合台按「保留第1輪，調整後續」，新人會編進第2輪起。
      </p>
      {status ? <p className="alert alert-success">{status}</p> : null}
      {error ? <p className="alert alert-danger">{error}</p> : null}
      <div className="grid two">
        <label className="field">
          每組人數
          <input className="input"
            type="number"
            min={2}
            max={8}
            value={groupSize}
            onChange={(e) => setGroupSize(Number(e.target.value) || 4)}
          />
        </label>
        <label className="field">
          輪數
          <input className="input"
            type="number"
            min={1}
            max={8}
            value={rounds}
            onChange={(e) => updateRounds(Number(e.target.value) || 3)}
          />
        </label>
      </div>
      <div className="grid two">
        {modeRows.map((mode, index) => (
          <label className="field" key={`mode-${index}`}>
            第 {index + 1} 輪評分
            <select className="select" value={mode} onChange={(e) => updateMode(index, e.target.value as MatchMode)}>
              {MATCH_MODES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="actions">
        <button className="btn btn-primary" type="button" disabled={busy || clearBusy} onClick={loadRosterAndOpen}>
          {busy ? "準備中…" : "載入已報到並打開媒合台"}
        </button>
        <a className="btn" href="/host/checkin">
          先做現場報到
        </a>
        <a className="btn" href="/match/match.html#host">
          只打開媒合台（用本機既有名單）
        </a>
        <button
          className="btn btn-quiet"
          type="button"
          disabled={busy || clearBusy}
          onClick={clearCurrentResults}
        >
          {clearBusy ? "清除中…" : "清除目前媒合結果"}
        </button>
      </div>
    </section>
  );
}

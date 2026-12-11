"use client";

import { useCallback, useEffect, useState } from "react";
import { formatWantDisplay } from "../lib/want";

type Submission = {
  id: number;
  name: string;
  chapter: string;
  role: string;
  company: string;
  industry: string;
  chain: string;
  have: string;
  want: string;
  created_at: string;
};

export function HostSubmissions() {
  const [rows, setRows] = useState<Submission[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/submissions", { credentials: "same-origin" });
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? "請先主辦登入" : "讀取失敗");
    const data = await res.json();
    setRows(data.submissions || []);
    return (data.submissions || []) as Submission[];
  }, []);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function review(id: number, action: "approve" | "reject") {
    setError("");
    setStatus("");
    const res = await fetch(`/api/submissions/${id}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "操作失敗");
      return;
    }
    setStatus(
      action === "approve"
        ? data.updatedExisting
          ? "已核准並更新正式名單名片欄"
          : "已核准並寫入正式名單"
        : "已拒絕申請",
    );
    await load();
  }

  async function approveAllConfirmed() {
    if (rows.length === 0) return;
    if (!window.confirm(`確定核准目前 ${rows.length} 筆待審？核准後會寫入／更新正式名單。`)) {
      return;
    }
    setError("");
    setStatus("");
    setBusy(true);
    try {
      const res = await fetch("/api/submissions/approve-all", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || (res.status === 401 || res.status === 403 ? "請先主辦登入" : "過審失敗"));
      }
      const approved = Number(data.approved || 0);
      setStatus(
        approved > 0
          ? `已核准 ${approved} 筆` +
              (data.updatedExisting ? `（其中 ${data.updatedExisting} 筆更新既有名單）` : "")
          : "目前沒有待審可核准",
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "過審失敗");
    } finally {
      setBusy(false);
    }
  }

  async function clearAllConfirmed() {
    if (rows.length === 0) return;
    if (!window.confirm(`確定清空目前 ${rows.length} 筆待審？不會寫入正式名單，訪客可重新送出。`)) {
      return;
    }
    setError("");
    setStatus("");
    setBusy(true);
    try {
      const res = await fetch("/api/submissions/clear", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || (res.status === 401 || res.status === 403 ? "請先主辦登入" : "清空失敗"));
      }
      setStatus(`已清空 ${Number(data.cleared || 0)} 筆待審`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "清空失敗");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">待審</p>
      <div className="actions" style={{ justifyContent: "space-between", marginBottom: 8, flexWrap: "wrap", gap: 8 }}>
        <h2 className="heading heading-sm">訪客媒合申請（{rows.length}）</h2>
        <div className="actions">
          <button
            className="btn"
            type="button"
            disabled={busy || rows.length === 0}
            onClick={clearAllConfirmed}
          >
            清空待審
          </button>
          <button
            className="btn"
            type="button"
            disabled={busy || rows.length === 0}
            onClick={approveAllConfirmed}
          >
            {busy ? "處理中…" : "全部核准"}
          </button>
        </div>
      </div>
      <p className="hint">訪客送出一律進待審。請逐筆核准，或「全部核准」寫入正式名單；卡住時可「清空待審」讓大家重送。</p>
      {status ? <p className="alert alert-success">{status}</p> : null}
      {error ? <p className="alert alert-danger">{error}</p> : null}
      {rows.length === 0 ? (
        <p className="meta">目前沒有待審申請。</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr className="table-row">
                <th className="table-heading">姓名</th>
                <th className="table-heading">分會／職務</th>
                <th className="table-heading">資源</th>
                <th className="table-heading"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr className="table-row" key={row.id}>
                  <td className="table-cell table-primary">
                    <strong>{row.name}</strong>
                    <div className="meta">{row.company || "—"}</div>
                  </td>
                  <td className="table-cell">
                    {row.chapter || "—"}
                    {row.role ? ` · ${row.role}` : ""}
                    <div className="meta">{row.industry}</div>
                  </td>
                  <td className="table-cell">
                    <div className="meta">有：{row.have || "未填"}</div>
                    <div className="meta">要：{formatWantDisplay(row.want || "")}</div>
                  </td>
                  <td className="table-cell">
                    <div className="actions">
                      <button className="btn btn-primary btn-xs" type="button" onClick={() => review(row.id, "approve")}>
                        核准
                      </button>
                      <button className="btn btn-quiet btn-xs" type="button" onClick={() => review(row.id, "reject")}>
                        拒絕
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

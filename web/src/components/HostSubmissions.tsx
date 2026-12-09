"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  const autoRan = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/submissions", { credentials: "same-origin" });
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? "請先主辦登入" : "讀取失敗");
    const data = await res.json();
    setRows(data.submissions || []);
    return (data.submissions || []) as Submission[];
  }, []);

  const approveAll = useCallback(async () => {
    const res = await fetch("/api/submissions/approve-all", {
      method: "POST",
      credentials: "same-origin",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || (res.status === 401 || res.status === 403 ? "請先主辦登入" : "自動過審失敗"));
    }
    return data as { approved?: number; updatedExisting?: number; failed?: number };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pending = await load();
        if (cancelled || autoRan.current) return;
        autoRan.current = true;
        if (!pending.length) return;
        setBusy(true);
        const result = await approveAll();
        if (cancelled) return;
        const approved = Number(result.approved || 0);
        if (approved > 0) {
          setStatus(
            `已自動過審 ${approved} 筆` +
              (result.updatedExisting ? `（其中 ${result.updatedExisting} 筆更新既有名單）` : ""),
          );
        }
        await load();
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "讀取失敗");
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [approveAll, load]);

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

  async function runAutoApprove() {
    setError("");
    setStatus("");
    setBusy(true);
    try {
      const result = await approveAll();
      const approved = Number(result.approved || 0);
      setStatus(
        approved > 0
          ? `已自動過審 ${approved} 筆` +
              (result.updatedExisting ? `（其中 ${result.updatedExisting} 筆更新既有名單）` : "")
          : "目前沒有待審可過審",
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "自動過審失敗");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <p className="kicker">待審</p>
      <div className="actions" style={{ justifyContent: "space-between", marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>訪客媒合申請（{rows.length}）</h2>
        <button className="secondary" type="button" disabled={busy || rows.length === 0} onClick={runAutoApprove}>
          {busy ? "過審中…" : "全部自動過審"}
        </button>
      </div>
      <p className="hint">訪客送出一律進待審（含已在名單者）。主辦開啟此頁會自動過審；也可手動核准／拒絕單筆。</p>
      {status ? <p className="status">{status}</p> : null}
      {error ? <p className="status error">{error}</p> : null}
      {rows.length === 0 ? (
        <p className="meta">目前沒有待審申請。</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>姓名</th>
                <th>分會／職務</th>
                <th>資源</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                    <div className="meta">{row.company || "—"}</div>
                  </td>
                  <td>
                    {row.chapter || "—"}
                    {row.role ? ` · ${row.role}` : ""}
                    <div className="meta">{row.industry}</div>
                  </td>
                  <td>
                    <div className="meta">有：{row.have || "未填"}</div>
                    <div className="meta">要：{formatWantDisplay(row.want || "")}</div>
                  </td>
                  <td>
                    <div className="actions">
                      <button className="primary" type="button" onClick={() => review(row.id, "approve")}>
                        核准
                      </button>
                      <button className="text-btn" type="button" onClick={() => review(row.id, "reject")}>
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

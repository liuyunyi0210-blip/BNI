"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { CHAPTERS, GUEST_CHAPTER, chapterLabel } from "../lib/constants";
import { formatWantDisplay, packWant, unpackWant } from "../lib/want";
import { ChainSelect } from "./ChainSelect";
import { RoleSelect } from "./RoleSelect";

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
  phone: string;
  email: string;
  notes: string;
  registered: boolean;
  checked_in?: boolean;
  active: boolean;
};

const emptyForm = {
  name: "",
  chapter: "大芯",
  role: "",
  company: "",
  industry: "",
  chain: "",
  have: "",
  wantNetwork: "",
  wantClients: "",
  phone: "",
  email: "",
  notes: "",
  registered: false,
};

export function AdminMembers() {
  const [members, setMembers] = useState<Member[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [registeredOnly, setRegisteredOnly] = useState(false);
  const [checkedInOnly, setCheckedInOnly] = useState(false);
  const [checkBusy, setCheckBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (registeredOnly) params.set("registered", "1");
    if (checkedInOnly) params.set("checked_in", "1");
    params.set("admin", "1");
    const res = await fetch(`/api/members?${params.toString()}`, { credentials: "same-origin" });
    if (!res.ok) {
      throw new Error(
        res.status === 401 ? "請先以主辦帳號登入" : res.status === 403 ? "只有主辦可以進入後台" : "讀取失敗",
      );
    }
    const data = await res.json();
    setMembers(data.members || []);
  }, [q, registeredOnly, checkedInOnly]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setStatus("");
    const payload = {
      name: form.name,
      chapter: form.chapter,
      role: form.role,
      company: form.company,
      industry: form.industry,
      chain: form.chain,
      have: form.have,
      want: packWant(form.wantNetwork, form.wantClients),
      phone: form.phone,
      email: form.email,
      notes: form.notes,
      registered: form.registered,
    };
    const res = await fetch(editId ? `/api/members/${editId}` : "/api/members", {
      method: editId ? "PATCH" : "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "儲存失敗");
      return;
    }
    setStatus(editId ? `已更新 ${data.member.name}` : `已新增 ${data.member.name}`);
    setForm(emptyForm);
    setEditId(null);
    await load();
  }

  function startEdit(member: Member) {
    const want = unpackWant(member.want || "");
    setEditId(member.id);
    setForm({
      name: member.name,
      chapter: member.chapter || "大芯",
      role: member.role || "",
      company: member.company || "",
      industry: member.industry || "",
      chain: member.chain || "",
      have: member.have || "",
      wantNetwork: want.network,
      wantClients: want.clients,
      phone: member.phone || "",
      email: member.email || "",
      notes: member.notes || "",
      registered: Boolean(member.registered),
    });
  }

  async function toggleCheckIn(member: Member, checkedIn: boolean) {
    setError("");
    setStatus("");
    setCheckBusy(member.id);
    setMembers((prev) => prev.map((row) => (row.id === member.id ? { ...row, checked_in: checkedIn } : row)));
    try {
      const res = await fetch("/api/match/checkins", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: member.name, chapter: member.chapter, checkedIn }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMembers((prev) =>
          prev.map((row) => (row.id === member.id ? { ...row, checked_in: member.checked_in } : row)),
        );
        setError(data.error || "報到沒有寫入");
        return;
      }
      setStatus(checkedIn ? `${member.name} 已現場報到` : `已取消 ${member.name} 的現場報到`);
    } catch {
      setMembers((prev) =>
        prev.map((row) => (row.id === member.id ? { ...row, checked_in: member.checked_in } : row)),
      );
      setError("報到沒有寫入");
    } finally {
      setCheckBusy(null);
    }
  }

  async function removeMember(member: Member) {
    if (!window.confirm(`確定停用 ${member.name}？`)) return;
    const res = await fetch(`/api/members/${member.id}`, { method: "DELETE", credentials: "same-origin" });
    if (!res.ok) {
      setError("停用失敗");
      return;
    }
    setStatus(`已停用 ${member.name}`);
    if (editId === member.id) {
      setEditId(null);
      setForm(emptyForm);
    }
    await load();
  }

  return (
    <div className="grid">
      {status ? <p className="alert alert-success">{status}</p> : null}
      {error ? <p className="alert alert-danger">{error}</p> : null}

      <section className="card">
        <p className="eyebrow">後台</p>
        <h2 className="heading heading-sm">{editId ? "編輯會員" : "新增會員"}</h2>
        <form className="form grid two" onSubmit={onSubmit}>
          <label className="field">
            姓名*
            <input className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="field">
            分會
            <select className="select"
              value={form.chapter}
              onChange={(e) => setForm({ ...form, chapter: e.target.value })}
            >
              {CHAPTERS.map((name) => (
                <option key={name} value={name}>
                  {chapterLabel(name)}
                </option>
              ))}
              <option value={GUEST_CHAPTER}>{GUEST_CHAPTER}</option>
            </select>
          </label>
          <label className="field">
            幹部職務
            <RoleSelect value={form.role} onChange={(role) => setForm({ ...form, role })} />
          </label>
          <label className="field">
            公司
            <input className="input"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
            />
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            行業別
            <input className="input"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
            />
          </label>
          <ChainSelect value={form.chain} onChange={(chain) => setForm({ ...form, chain })} />
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            我有的資源
            <textarea className="input"
              value={form.have}
              onChange={(e) => setForm({ ...form, have: e.target.value })}
            />
            <span className="field-hint">請填寫你的BNI第二表：GAINS的人脈資源</span>
          </label>
          <div className="want-pair">
            <label className="field">
              想要的資源 · 業務人脈
              <textarea className="input"
                value={form.wantNetwork}
                onChange={(e) => setForm({ ...form, wantNetwork: e.target.value })}
              />
              <span className="field-hint">請填寫你的BNI第三表：業務人脈圈之內容</span>
            </label>
            <label className="field">
              想要的資源 · 目標客戶
              <textarea className="input"
                value={form.wantClients}
                onChange={(e) => setForm({ ...form, wantClients: e.target.value })}
              />
              <span className="field-hint">請填寫你的BNI第四表：十大客戶表之內容</span>
            </label>
          </div>
          <label className="field">
            電話
            <input className="input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="field">
            信箱
            <input className="input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="check" style={{ gridColumn: "1 / -1" }}>
            <input
              className="checkbox"
              type="checkbox"
              checked={form.registered}
              onChange={(e) => setForm({ ...form, registered: e.target.checked })}
            />
            已報名（網路預先填寫，不等於現場報到）
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            備註
            <input className="input"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>
          <div className="actions" style={{ gridColumn: "1 / -1" }}>
            <button className="btn btn-primary" type="submit">
              {editId ? "儲存變更" : "新增"}
            </button>
            {editId ? (
              <button
                className="btn"
                type="button"
                onClick={() => {
                  setEditId(null);
                  setForm(emptyForm);
                }}
              >
                取消編輯
              </button>
            ) : null}
            <button
              className="btn"
              type="button"
              onClick={async () => {
                const res = await fetch("/api/members/export", { credentials: "same-origin" });
                if (!res.ok) {
                  setError("匯出失敗，請先主辦登入");
                  return;
                }
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "bni-members.csv";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              匯出 CSV
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="actions" style={{ justifyContent: "space-between", marginBottom: 8 }}>
          <h2 className="heading heading-sm">
            會員列表（{members.length}）
            <span className="meta">
              已報名 {members.filter((member) => member.registered).length} 人 · 已報到{" "}
              {members.filter((member) => member.checked_in).length} 人會進這一場媒合
            </span>
          </h2>
          <label className="check">
            <input
              className="checkbox"
              type="checkbox"
              checked={registeredOnly}
              onChange={(e) => setRegisteredOnly(e.target.checked)}
            />
            只看已報名
          </label>
          <label className="check">
            <input
              className="checkbox"
              type="checkbox"
              checked={checkedInOnly}
              onChange={(e) => setCheckedInOnly(e.target.checked)}
            />
            只看已報到
          </label>
          <label className="field" style={{ margin: 0, minWidth: 220 }}>
            搜尋
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="姓名／公司／資源" />
          </label>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr className="table-row">
                <th className="table-heading">姓名</th>
                <th className="table-heading">分會／職務</th>
                <th className="table-heading">公司／行業</th>
                <th className="table-heading">資源</th>
                <th className="table-heading"></th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr className="table-row" key={member.id}>
                  <td className="table-cell table-primary">
                    <strong>{member.name}</strong>
                    {member.registered ? <span className="badge badge-outline">已報名</span> : null}
                    {member.checked_in ? <span className="badge badge-success">已報到</span> : null}
                    <label className="check">
                      <input
                        className="checkbox"
                        type="checkbox"
                        checked={Boolean(member.checked_in)}
                        disabled={checkBusy === member.id}
                        onChange={(e) => toggleCheckIn(member, e.target.checked)}
                      />
                      現場報到
                    </label>
                  </td>
                  <td className="table-cell">
                    {member.chapter || "—"}
                    {member.role ? ` · ${member.role}` : ""}
                  </td>
                  <td className="table-cell">
                    {member.company || "—"}
                    <div className="meta">{member.industry}</div>
                  </td>
                  <td className="table-cell">
                    <div className="meta">有：{member.have || "未填"}</div>
                    <div className="meta">要：{formatWantDisplay(member.want || "")}</div>
                  </td>
                  <td className="table-cell">
                    {member.id < 0 ? (
                      <span className="meta">待審，已在名單</span>
                    ) : (
                      <div className="actions">
                        <button className="btn btn-quiet btn-xs" type="button" onClick={() => startEdit(member)}>
                          編輯
                        </button>
                        <button className="btn btn-quiet btn-xs" type="button" onClick={() => removeMember(member)}>
                          停用
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

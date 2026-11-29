"use client";

import { useEffect, useMemo, useState } from "react";
import { CHAPTERS, GUEST_CHAPTER } from "../lib/constants";
import { formatWantDisplay } from "../lib/want";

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

export function MemberDirectory() {
  const [members, setMembers] = useState<Member[]>([]);
  const [q, setQ] = useState("");
  const [chapter, setChapter] = useState("");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [sample, setSample] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const PAGE_SIZE = 50;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (chapter) params.set("chapter", chapter);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(offset));
    setLoading(true);
    fetch(`/api/members?${params.toString()}`, {
      signal: controller.signal,
      credentials: "same-origin",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 429 ? "請求過於頻繁，請稍後再試" : "讀取失敗");
        return res.json();
      })
      .then((data) => {
        setMembers((prev) => (offset === 0 ? (data.members || []) : [...prev, ...(data.members || [])]));
        setHasMore(Boolean(data.hasMore));
        setSample(Boolean(data.sample));
        setError("");
      })
      .catch((err: Error) => {
        if (err.name === "AbortError") return;
        setError(err.message || "讀取失敗");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [q, chapter, offset]);

  useEffect(() => {
    setOffset(0);
  }, [q, chapter]);

  const countLabel = useMemo(() => `${members.length} 人`, [members.length]);

  return (
    <div className="grid">
      {sample ? (
        <p className="callout">目前是本機示範資料庫（尚未連正式 Postgres）。發布後名單會持久保存。</p>
      ) : null}
      {error ? <p className="status error">{error}</p> : null}
      <div className="panel">
        <div className="grid filters">
          <label className="field">
            搜尋
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="姓名、公司、行業、資源"
            />
          </label>
          <label className="field">
            分會
            <select value={chapter} onChange={(e) => setChapter(e.target.value)}>
              <option value="">全部分會</option>
              {CHAPTERS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value={GUEST_CHAPTER}>{GUEST_CHAPTER}</option>
            </select>
          </label>
          <p className="meta" style={{ marginBottom: 12 }}>
            {loading ? "載入中…" : countLabel}
          </p>
        </div>
      </div>
      {!loading && members.length === 0 ? (
        <p className="panel hint">還沒有會員。請到後台匯入 CSV，或手動新增。</p>
      ) : (
        <div className="card-list">
          {members.map((member) => (
            <article key={member.id} className="member-card">
              <h3>
                {member.name}
                {member.role ? <span className="tag">{member.role}</span> : null}
              </h3>
              <p>
                {[
                  member.chapter
                    ? (member.chapter === GUEST_CHAPTER ? GUEST_CHAPTER : `${member.chapter}分會`)
                    : "",
                  member.industry,
                  member.company,
                ]
                  .filter(Boolean)
                  .join(" · ") || "尚未填公司行業"}
              </p>
              {member.chain ? <p>產業鏈：{member.chain}</p> : null}
              <p>有的：{member.have || "未填"}</p>
              <p>想要：{formatWantDisplay(member.want || "")}</p>
            </article>
          ))}
        </div>
      )}
      {!loading && hasMore ? (
        <div className="actions">
          <button className="secondary" type="button" onClick={() => setOffset(members.length)}>
            載入更多
          </button>
        </div>
      ) : null}
    </div>
  );
}

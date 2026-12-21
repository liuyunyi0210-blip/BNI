"use client";

import { useEffect, useState } from "react";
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

const PAGE_SIZE = 50;
const SEARCH_DELAY_MS = 350;
const CHAPTER_FILTERS = [...CHAPTERS, GUEST_CHAPTER] as string[];

function chapterLabel(chapter: string) {
  if (!chapter) return "";
  return chapter === GUEST_CHAPTER ? GUEST_CHAPTER : `${chapter}分會`;
}

export function MemberDirectory() {
  const [members, setMembers] = useState<Member[]>([]);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [chapter, setChapter] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialChapter = params.get("chapter") || "";
    const initialQ = params.get("q") || "";
    if (initialChapter) setChapter(initialChapter);
    if (initialQ) setQ(initialQ);
  }, []);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [sample, setSample] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    setOffset(0);
  }, [debouncedQ, chapter]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (debouncedQ) params.set("q", debouncedQ);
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
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedQ, chapter, offset]);

  const filtered = Boolean(debouncedQ || chapter);

  function blockClipboard(event: { preventDefault(): void }) {
    event.preventDefault();
  }

  return (
    <div
      className="grid roster-guard"
      onCopy={blockClipboard}
      onCut={blockClipboard}
      onContextMenu={blockClipboard}
    >
      {sample ? (
        <p className="alert alert-info">目前是本機示範資料庫（尚未連正式 Postgres）。發布後名單會持久保存。</p>
      ) : null}
      {error ? (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="card filter-bar">
        <label className="field search-field">
          搜尋
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="姓名、公司、行業、資源"
            className="input roster-search"
          />
        </label>
        <div className="filter-chips" role="radiogroup" aria-label="分會篩選">
          {["", ...CHAPTER_FILTERS].map((name) => (
            <label key={name || "all"} className="chip chip-lg">
              <input
                type="radio"
                className="chip-input"
                name="chapter-filter"
                value={name}
                checked={chapter === name}
                onChange={() => setChapter(name)}
              />
              {name ? chapterLabel(name) : "全部"}
            </label>
          ))}
        </div>
        <p className="meta result-count" aria-live="polite">
          {loading && members.length === 0 ? "載入中…" : `${members.length} 人${hasMore ? "+" : ""}`}
        </p>
      </div>

      {loading && members.length === 0 ? (
        <div className="card-list" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton member-skeleton" />
          ))}
        </div>
      ) : null}

      {!loading && members.length === 0 ? (
        <p className="card hint">
          {filtered ? "找不到符合條件的會員，換個關鍵字或分會試試。" : "還沒有會員。請到後台匯入 CSV，或手動新增。"}
        </p>
      ) : null}

      {members.length > 0 ? (
        <div className={`card-list no-copy${loading ? " is-loading" : ""}`} aria-label="會員公開型錄">
          {members.map((member) => {
            const sub = [member.industry, member.company].filter(Boolean).join(" · ");
            return (
              <article key={member.id} className="card member-card no-copy">
                <header className="member-head">
                  <span className="avatar avatar-lg" aria-hidden="true">
                    {member.name.slice(0, 1)}
                  </span>
                  <div className="member-title">
                    <h3>
                      {member.name}
                      {member.role ? <span className="badge badge-outline">{member.role}</span> : null}
                    </h3>
                    <p className="member-chapter">{chapterLabel(member.chapter) || "尚未填分會"}</p>
                  </div>
                </header>
                <p className="member-sub">{sub || "尚未填公司行業"}</p>
                {member.chain ? <p className="member-chain">產業鏈：{member.chain}</p> : null}
                <dl className="member-resources">
                  <div>
                    <dt>有的</dt>
                    <dd>{member.have || "未填"}</dd>
                  </div>
                  <div>
                    <dt>想要</dt>
                    <dd>{formatWantDisplay(member.want || "")}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      ) : null}

      {!loading && hasMore ? (
        <div className="actions">
          <button className="btn" type="button" onClick={() => setOffset(members.length)}>
            載入更多
          </button>
        </div>
      ) : null}
    </div>
  );
}

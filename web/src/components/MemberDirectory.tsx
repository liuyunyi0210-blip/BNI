"use client";

import Link from "next/link";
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

type Summary = { total: number; chapters: { chapter: string; count: number }[] };

const CHAPTER_FILTERS = [...CHAPTERS, GUEST_CHAPTER] as string[];

function chapterLabel(chapter: string) {
  if (!chapter) return "";
  return chapter === GUEST_CHAPTER ? GUEST_CHAPTER : `${chapter}分會`;
}

function matches(member: Member, needle: string) {
  if (!needle) return true;
  const hay = [member.name, member.company, member.industry, member.have, member.want, member.role]
    .join("\n")
    .toLowerCase();
  return hay.includes(needle);
}

export function MemberDirectory() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [sample, setSample] = useState(false);
  const [q, setQ] = useState("");
  const [chapter, setChapter] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const init = { signal: controller.signal, credentials: "same-origin" as const };
    (async () => {
      try {
        const hostRes = await fetch("/api/members?admin=1", init);
        if (hostRes.ok) {
          const data = await hostRes.json();
          setMembers(data.members || []);
          setSample(Boolean(data.sample));
          return;
        }
        if (hostRes.status !== 401 && hostRes.status !== 403) throw new Error("讀取失敗");
        const res = await fetch("/api/members", init);
        if (!res.ok) throw new Error(res.status === 429 ? "請求過於頻繁，請稍後再試" : "讀取失敗");
        const data = await res.json();
        setSummary({ total: data.total || 0, chapters: data.chapters || [] });
        setSample(Boolean(data.sample));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError((err as Error).message || "讀取失敗");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (members || []).filter((m) => (!chapter || m.chapter === chapter) && matches(m, needle));
  }, [members, q, chapter]);

  const filtered = Boolean(q.trim() || chapter);

  return (
    <div className="grid">
      {sample ? (
        <p className="callout">目前是本機示範資料庫（尚未連正式 Postgres）。發布後名單會持久保存。</p>
      ) : null}
      {error ? (
        <p className="status error" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="card-list" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="member-card skeleton" />
          ))}
        </div>
      ) : null}

      {!loading && summary ? (
        <section className="panel">
          <p className="kicker">分會人數</p>
          <h2>
            共 {summary.total} 位會員
          </h2>
          {summary.chapters.length > 0 ? (
            <ul className="chapter-counts">
              {summary.chapters.map((row) => (
                <li key={row.chapter || "none"}>
                  <span>{chapterLabel(row.chapter) || "未分會"}</span>
                  <strong>{row.count} 人</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">目前還沒有會員資料。</p>
          )}
          <p className="hint">
            為保護會員個資，完整名單僅主辦登入後可看。想加入媒合請先
            <Link href="/register">登錄媒合資料</Link>
            ；主辦請從 <Link href="/host">主辦入口</Link> 登入。
          </p>
        </section>
      ) : null}

      {!loading && members ? (
        <>
          <div className="panel filter-bar">
            <label className="field search-field">
              搜尋
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="姓名、公司、行業、資源"
              />
            </label>
            <div className="filter-chips" role="group" aria-label="分會篩選">
              <button
                type="button"
                className={`filter-chip${chapter === "" ? " is-on" : ""}`}
                aria-pressed={chapter === ""}
                onClick={() => setChapter("")}
              >
                全部
              </button>
              {CHAPTER_FILTERS.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={`filter-chip${chapter === name ? " is-on" : ""}`}
                  aria-pressed={chapter === name}
                  onClick={() => setChapter(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            <p className="meta result-count" aria-live="polite">
              {visible.length} 人
            </p>
          </div>

          {visible.length === 0 ? (
            <p className="panel hint">
              {filtered
                ? "找不到符合條件的會員，換個關鍵字或分會試試。"
                : "還沒有會員。請到後台匯入 CSV，或手動新增。"}
            </p>
          ) : (
            <div className="card-list">
              {visible.map((member) => {
                const sub = [member.industry, member.company].filter(Boolean).join(" · ");
                return (
                  <article key={member.id} className="member-card">
                    <header className="member-head">
                      <span className="avatar" aria-hidden="true">
                        {member.name.slice(0, 1)}
                      </span>
                      <div className="member-title">
                        <h3>
                          {member.name}
                          {member.role ? <span className="tag">{member.role}</span> : null}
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
          )}
        </>
      ) : null}
    </div>
  );
}

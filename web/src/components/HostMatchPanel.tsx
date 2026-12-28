"use client";

import { useMemo, useState } from "react";
import { canonicalChapter } from "../lib/constants";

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

type GroupMate = {
  name: string;
  industry: string;
  company: string;
  chain: string;
  chapter: string;
};

type GroupRound = {
  group: number;
  why: string;
  leader: string;
  mates: GroupMate[];
};

type GroupCard = {
  name: string;
  rounds: GroupRound[];
};

type HostPerson = {
  id: string;
  name: string;
  company: string;
  industry: string;
  chain: string;
  chapter: string;
  role: string;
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

function clean(text: unknown, max = 40): string {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function shortNameEquals(a: string, b: string): boolean {
  const left = clean(a, 20);
  const right = clean(b, 20);
  if (!left || !right) return false;
  if (left === right) return true;
  return left.replace(/\s+/g, "") === right.replace(/\s+/g, "");
}

function fingerprint(roster: HostPerson[]): string {
  return roster
    .map((person) =>
      [
        person.id,
        person.name,
        person.company,
        person.industry,
        person.chain,
        person.chapter,
        person.role,
        person.have,
        person.want,
      ].join("\u0001"),
    )
    .sort()
    .join("\u0002");
}

function findMember(members: Member[], name: string): Member | undefined {
  return members.find((row) => shortNameEquals(row.name, name));
}

function rebuildRoundGroupsFromCards(
  cards: GroupCard[],
  byName: Map<string, HostPerson>,
): { roundGroups: string[][][]; leaders: string[][]; lateJoiners: string[] } {
  const roundCount = Math.max(1, ...cards.map((card) => card.rounds.length));
  const roundGroups: string[][][] = [];
  const leaders: string[][] = [];
  const lateJoiners: string[] = [];

  for (let r = 0; r < roundCount; r += 1) {
    const groupMap = new Map<number, string[]>();
    const leaderByGroup = new Map<number, string>();
    for (const card of cards) {
      const person = byName.get(clean(card.name, 20));
      if (!person) continue;
      const round = card.rounds[r];
      if (!round || !Number.isInteger(round.group) || round.group < 1) {
        if (r === 0) lateJoiners.push(person.id);
        continue;
      }
      const list = groupMap.get(round.group) || [];
      list.push(person.id);
      groupMap.set(round.group, list);
      if (round.leader) {
        const leader = byName.get(clean(round.leader, 20));
        if (leader) leaderByGroup.set(round.group, leader.id);
      }
    }
    const maxGroup = Math.max(0, ...groupMap.keys());
    const groups: string[][] = [];
    const leadRow: string[] = [];
    for (let g = 1; g <= maxGroup; g += 1) {
      const ids = groupMap.get(g) || [];
      groups.push(ids);
      leadRow.push(leaderByGroup.get(g) || ids[0] || "");
    }
    roundGroups.push(groups);
    leaders.push(leadRow);
  }

  return { roundGroups, leaders, lateJoiners: Array.from(new Set(lateJoiners)) };
}

function buildHostBundle(input: {
  sessionId: string;
  groupSize: number;
  rounds: number;
  modes: MatchMode[];
  rosterNames: string[];
  plan: {
    roundCount: number;
    sizes: number[];
    modes: MatchMode[];
    at: number;
    cards: GroupCard[];
    roundGroups?: string[][][];
    leaders?: string[][];
    preservedFirstRound?: boolean;
    lateJoiners?: string[];
  };
  members: Member[];
}) {
  const roster: HostPerson[] = input.rosterNames.map((rawName, index) => {
    const name = clean(rawName, 20);
    const member =
      findMember(input.members, name) ||
      input.members.find((row) => shortNameEquals(row.name, name));
    const card = input.plan.cards.find((item) => shortNameEquals(item.name, name));
    const mateHint = card?.rounds.find((round) => round.mates.length)?.mates[0];
    return {
      id: member ? `db${member.id}` : `n${index}_${name}`,
      name: member ? clean(member.name, 20) : name,
      company: clean(member?.company || mateHint?.company || "", 40),
      industry: clean(member?.industry || mateHint?.industry || "", 40),
      chain: clean(member?.chain || mateHint?.chain || "", 80),
      chapter: canonicalChapter(clean(member?.chapter || mateHint?.chapter || "", 20)),
      role: clean(member?.role || "", 20),
      have: clean(member?.have || "", 120),
      want: clean(member?.want || "", 120),
    };
  });

  const byName = new Map(roster.map((person) => [clean(person.name, 20), person]));
  const cardsById: Record<string, GroupCard> = {};
  for (const card of input.plan.cards) {
    const person = byName.get(clean(card.name, 20));
    if (!person) continue;
    cardsById[person.id] = {
      name: person.name,
      rounds: card.rounds.map((round) => ({
        group: Number(round.group) || 0,
        why: clean(round.why, 80),
        leader: clean(round.leader, 40),
        mates: (round.mates || []).map((mate) => ({
          name: clean(mate.name, 40),
          industry: clean(mate.industry, 40),
          company: clean(mate.company, 40),
          chain: clean(mate.chain, 80),
          chapter: canonicalChapter(clean(mate.chapter, 20)),
        })),
      })),
    };
  }

  const rebuilt = rebuildRoundGroupsFromCards(input.plan.cards, byName);
  // 伺服器若已存 roundGroups（id），優先改寫成目前本機 id
  let roundGroups = rebuilt.roundGroups;
  let leaders = rebuilt.leaders;
  if (Array.isArray(input.plan.roundGroups) && input.plan.roundGroups.length) {
    const idSet = new Set(roster.map((person) => person.id));
    const looksLikeCurrentIds = input.plan.roundGroups.some((groups) =>
      groups.some((ids) => ids.some((id) => idSet.has(id))),
    );
    if (looksLikeCurrentIds) {
      roundGroups = input.plan.roundGroups;
      leaders = Array.isArray(input.plan.leaders) && input.plan.leaders.length ? input.plan.leaders : rebuilt.leaders;
    }
  }

  const plan = {
    sessionId: input.sessionId,
    roundGroups,
    leaders,
    cards: cardsById,
    modes: input.plan.modes.length ? input.plan.modes : input.modes,
    groupSize: input.groupSize,
    roundsRequested: input.rounds,
    roundCount: roundGroups.length || input.plan.roundCount || input.rounds,
    sizes: input.plan.sizes || [],
    at: input.plan.at || Date.now(),
    fingerprint: fingerprint(roster),
    highlights: roundGroups.map((groups) => groups.map(() => "")),
    linked: roundGroups.map(() => 0),
    repeats: [] as string[],
    repeatPairs: 0,
    singleGroup: roundGroups[0]?.length === 1,
    oversized: false,
    preservedFirstRound: Boolean(input.plan.preservedFirstRound),
    lateJoiners: rebuilt.lateJoiners,
  };

  const chapterRoster = roster.map((person) => [
    person.name,
    person.company,
    person.industry,
    person.have,
    person.chapter,
  ]);

  return { roster, plan, chapterRoster };
}

export type HostMatchPage = "roster" | "results" | "rankings";

function openMatchHtml(panel: "setup" | "board" | "stats") {
  try {
    sessionStorage.setItem("bni-match-open-panel", panel);
  } catch {
    /* ignore */
  }
  window.location.href = `/match/match.html#host/${panel}`;
}

export function HostMatchPanel({ page = "roster" }: { page?: HostMatchPage }) {
  const [groupSize, setGroupSize] = useState(4);
  const [rounds, setRounds] = useState(3);
  const [modes, setModes] = useState<MatchMode[]>(() => defaultModes(3));
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadBusy, setLoadBusy] = useState(false);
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
        chapter: canonicalChapter(m.chapter || ""),
        role: m.role || "",
        have: m.have || "",
        want: m.want || "",
      }));
      const chapterRoster = members.map((m) => [
        m.name,
        m.company || "",
        m.industry || "",
        m.have || "",
        canonicalChapter(m.chapter || ""),
      ]);
      localStorage.setItem("bni-match-roster-v1", JSON.stringify(roster));
      localStorage.setItem("bni-match-chapter-v1", JSON.stringify(chapterRoster));
      // 保留本機既有分組：名單有增減時，到媒合台依單一輪次手動加人／移出。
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
          ? `已更新 ${roster.length} 位已報到名單（保留既有分組）。正在打開名單載入頁…`
          : `已帶入 ${roster.length} 位已報到的人，正在打開名單載入頁…`,
      );
      openMatchHtml("setup");
    } catch {
      setError("無法載入名單");
    } finally {
      setBusy(false);
    }
  }

  async function loadCurrentSessionIntoLocal(target: "board" | "stats") {
    setLoadBusy(true);
    setError("");
    setStatus("");
    try {
      const [sessionRes, membersRes, checkedRes] = await Promise.all([
        fetch("/api/match/sessions/current", { credentials: "same-origin" }),
        fetch("/api/members?admin=1", { credentials: "same-origin" }),
        fetch("/api/members?admin=1&checked_in=1", { credentials: "same-origin" }),
      ]);
      const sessionData = (await sessionRes.json().catch(() => ({}))) as {
        error?: string;
        eventTitle?: string;
        session?: {
          id: string;
          title: string;
          groupSize: number;
          rounds: number;
          modes: MatchMode[];
          roster: string[];
          plan: {
            roundCount: number;
            sizes: number[];
            modes: MatchMode[];
            at: number;
            cards: GroupCard[];
            roundGroups?: string[][][];
            leaders?: string[][];
            preservedFirstRound?: boolean;
            lateJoiners?: string[];
          };
        };
      };
      const membersData = (await membersRes.json().catch(() => ({}))) as {
        error?: string;
        members?: Member[];
      };
      const checkedData = (await checkedRes.json().catch(() => ({}))) as {
        error?: string;
        members?: Member[];
      };
      if (!sessionRes.ok) {
        setError(
          sessionData.error ||
            (sessionRes.status === 401 || sessionRes.status === 403 ? "請先主辦登入" : "讀取目前配對失敗"),
        );
        return;
      }
      if (!membersRes.ok) {
        setError(membersData.error || "讀取會員資料失敗");
        return;
      }
      if (!checkedRes.ok) {
        setError(checkedData.error || "讀取已報到名單失敗");
        return;
      }
      const session = sessionData.session;
      if (!session?.plan?.cards?.length) {
        setError("目前場次還沒有可載入的配對");
        return;
      }

      const members = membersData.members || [];
      const checkedIn = checkedData.members || [];
      const bundle = buildHostBundle({
        sessionId: session.id,
        groupSize: session.groupSize,
        rounds: session.rounds,
        modes: session.modes,
        rosterNames: session.roster,
        plan: session.plan,
        members,
      });

      // 已報到但不在目前配對名單的人：併入媒合台，方便「已報到未分組」直接寫組別。
      let pendingSeat = 0;
      for (const row of checkedIn) {
        const name = clean(row.name, 20);
        if (!name) continue;
        if (bundle.roster.some((person) => shortNameEquals(person.name, name))) continue;
        bundle.roster.push({
          id: `db${row.id}`,
          name: clean(row.name, 20),
          company: clean(row.company, 40),
          industry: clean(row.industry, 40),
          chain: clean(row.chain, 80),
          chapter: canonicalChapter(clean(row.chapter, 20)),
          role: clean(row.role, 20),
          have: clean(row.have, 120),
          want: clean(row.want, 120),
        });
        pendingSeat += 1;
      }
      bundle.plan.fingerprint = fingerprint(bundle.roster);
      const chapterRoster = [
        ...bundle.chapterRoster,
        ...checkedIn.map((row) => [
          clean(row.name, 20),
          clean(row.company, 40),
          clean(row.industry, 40),
          clean(row.have, 120),
          canonicalChapter(clean(row.chapter, 20)),
        ]),
      ];

      localStorage.setItem("bni-match-roster-v1", JSON.stringify(bundle.roster));
      localStorage.setItem("bni-match-chapter-v1", JSON.stringify(chapterRoster));
      localStorage.setItem("bni-match-plan-v1", JSON.stringify(bundle.plan));
      localStorage.setItem(
        "bni-match-host-settings-v1",
        JSON.stringify({
          groupSize: session.groupSize,
          rounds: session.rounds,
          modes: session.modes,
          at: Date.now(),
        }),
      );
      setGroupSize(session.groupSize);
      setRounds(session.rounds);
      setModes(session.modes);
      const title = sessionData.eventTitle ? `「${sessionData.eventTitle}」` : "目前場次";
      const where = target === "stats" ? "排行榜" : "媒合結果";
      setStatus(
        pendingSeat > 0
          ? `已載入 ${title} 的配對（${bundle.roster.length} 人，其中 ${pendingSeat} 位已報到未分組），正在打開${where}…`
          : `已載入 ${title} 的配對（${bundle.roster.length} 人），正在打開${where}…`,
      );
      openMatchHtml(target);
    } catch {
      setError(target === "stats" ? "無法打開排行榜" : "無法載入目前配對");
    } finally {
      setLoadBusy(false);
    }
  }

  function openCurrentMatch() {
    void loadCurrentSessionIntoLocal("board");
  }

  function openRankings() {
    void loadCurrentSessionIntoLocal("stats");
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

  if (page === "results") {
    return (
      <section className="card">
        <p className="eyebrow">媒合結果</p>
        <h2 className="heading heading-sm">分組表與座位調整</h2>
        <p className="hint">
          打開目前場次的分組結果。可在「已報到未分組」直接寫組別，或用各組「加入本組」；不會重跑媒合。清除結果會讓前台回到等待媒合，場次本身不關閉。
        </p>
        {status ? <p className="alert alert-success">{status}</p> : null}
        {error ? <p className="alert alert-danger">{error}</p> : null}
        <div className="actions">
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy || loadBusy || clearBusy}
            onClick={openCurrentMatch}
          >
            {loadBusy ? "載入配對中…" : "打開媒合結果"}
          </button>
          <button
            className="btn"
            type="button"
            disabled={busy || loadBusy || clearBusy}
            onClick={() => openMatchHtml("board")}
          >
            用本機既有配對打開
          </button>
          <a className="btn" href="/host/match">
            回名單載入
          </a>
          <button
            className="btn btn-quiet"
            type="button"
            disabled={busy || loadBusy || clearBusy}
            onClick={clearCurrentResults}
          >
            {clearBusy ? "清除中…" : "清除目前媒合結果"}
          </button>
        </div>
      </section>
    );
  }

  if (page === "rankings") {
    return (
      <section className="card">
        <p className="eyebrow">排行榜</p>
        <h2 className="heading heading-sm">人脈統計與填答總覽</h2>
        <p className="hint">
          打開人脈／商機／約121排行榜與各會員填答總覽。會先載入目前場次配對與已同步的引薦資料。
        </p>
        {status ? <p className="alert alert-success">{status}</p> : null}
        {error ? <p className="alert alert-danger">{error}</p> : null}
        <div className="actions">
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy || loadBusy || clearBusy}
            onClick={openRankings}
          >
            {loadBusy ? "載入中…" : "打開排行榜"}
          </button>
          <button
            className="btn"
            type="button"
            disabled={busy || loadBusy || clearBusy}
            onClick={() => openMatchHtml("stats")}
          >
            用本機既有統計打開
          </button>
          <a className="btn" href="/host/match/results">
            回媒合結果
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <p className="eyebrow">名單載入</p>
      <h2 className="heading heading-sm">已報到名單與媒合設定</h2>
      <p className="hint">
        會寫進目前開啟的場次。只會把這一場已報到的人帶進媒合；網路預先填寫的已報名，還要在現場報到勾過才算到。每輪可選資源媒合／產業鏈／同客群。載入後可在媒合台開始分組。
      </p>
      {status ? <p className="alert alert-success">{status}</p> : null}
      {error ? <p className="alert alert-danger">{error}</p> : null}
      <div className="grid two">
        <label className="field">
          每組人數
          <input
            className="input"
            type="number"
            min={2}
            max={8}
            value={groupSize}
            onChange={(e) => setGroupSize(Number(e.target.value) || 4)}
          />
        </label>
        <label className="field">
          輪數
          <input
            className="input"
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
        <button className="btn btn-primary" type="button" disabled={busy || loadBusy || clearBusy} onClick={loadRosterAndOpen}>
          {busy ? "準備中…" : "載入已報到並打開名單頁"}
        </button>
        <a className="btn" href="/host/checkin">
          先做現場報到
        </a>
        <button className="btn" type="button" disabled={busy || loadBusy || clearBusy} onClick={() => openMatchHtml("setup")}>
          用本機既有名單打開
        </button>
        <a className="btn" href="/host/match/results">
          去媒合結果
        </a>
      </div>
    </section>
  );
}

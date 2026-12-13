"use client";

import Link from "next/link";
import { useDeviceBound } from "./useDeviceBound";

const ENTRIES = [
  {
    href: "/register",
    kicker: "會員",
    title: "登錄媒合資料",
    hint: "填姓名、分會、有的／想要的資源。送出後會跳出訊息窗，寫明已送出或沒有送出。",
    icon: "✍",
  },
  {
    href: "/host",
    kicker: "主辦",
    title: "主辦入口",
    hint: "登入後管理名冊、待審申請與現場媒合設定。",
    icon: "⚙",
  },
] as const;

/** 已綁定的手機隱藏登錄／主辦入口卡，直接看組別與型錄。 */
export function HomeEntries() {
  const { bound, ready } = useDeviceBound();
  if (ready && bound) return null;

  return (
    <nav className="entry-grid" aria-label="快速入口" aria-hidden={ready ? undefined : true}>
      {ENTRIES.map((entry) => (
        <Link key={entry.href} className="card card-interactive entry-card" href={entry.href}>
          <span className="entry-icon" aria-hidden="true">
            {entry.icon}
          </span>
          <span className="entry-body">
            <span className="eyebrow">{entry.kicker}</span>
            <span className="entry-title">{entry.title}</span>
            <span className="hint">{entry.hint}</span>
          </span>
          <span className="entry-arrow" aria-hidden="true">
            →
          </span>
        </Link>
      ))}
    </nav>
  );
}

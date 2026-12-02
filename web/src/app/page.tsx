import Link from "next/link";
import { MemberDirectory } from "../components/MemberDirectory";
import { PublicNav } from "../components/PublicNav";

const ENTRIES = [
  {
    href: "/register",
    kicker: "會員",
    title: "登錄媒合資料",
    hint: "填姓名、分會、有的／想要的資源，送出後待主辦核准。",
    icon: "✍",
  },
  {
    href: "/match/match.html",
    kicker: "會員",
    title: "我的組別",
    hint: "用結果碼打開每一輪的桌子與同組夥伴。",
    icon: "⌗",
  },
  {
    href: "/host",
    kicker: "主辦",
    title: "主辦入口",
    hint: "登入後管理名冊、待審申請與現場媒合設定。",
    icon: "⚙",
  },
] as const;

export default function HomePage() {
  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="mark">BNI</p>
          <h1>現場媒合 · 訪客區</h1>
          <p className="sub">未登入可查看會員名單、登錄媒合資料、打開自己的組別；主辦入口在右上角。</p>
        </div>
        <PublicNav current="home" />
      </header>

      <nav className="entry-grid" aria-label="快速入口">
        {ENTRIES.map((entry) => (
          <Link key={entry.href} className="entry-card" href={entry.href}>
            <span className="entry-icon" aria-hidden="true">
              {entry.icon}
            </span>
            <span className="entry-body">
              <span className="kicker">{entry.kicker}</span>
              <span className="entry-title">{entry.title}</span>
              <span className="hint">{entry.hint}</span>
            </span>
            <span className="entry-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        ))}
      </nav>

      <section className="section-head" aria-labelledby="directory-title">
        <p className="kicker">公開名單</p>
        <h2 id="directory-title">會員列表</h2>
        <p className="hint">直接公開顯示全部會員，也可再用分會或關鍵字快速篩選。</p>
      </section>

      <MemberDirectory />
    </main>
  );
}

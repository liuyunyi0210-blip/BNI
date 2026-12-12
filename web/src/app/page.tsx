import Link from "next/link";
import { MemberDirectory } from "../components/MemberDirectory";
import { MyGroup } from "../components/MyGroup";
import { PublicNav } from "../components/PublicNav";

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

export default function HomePage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI</p>
          <h1 className="heading heading-xl">現場媒合 · 訪客區</h1>
          <p className="lead lead-sm sub">用這支手機登錄媒合資料。這次會自動帶入目前場次，不必選場次、也不必掃條碼；主持完成媒合後，組別會直接顯示在下面。</p>
        </div>
        <PublicNav current="home" />
      </header>

      <nav className="entry-grid" aria-label="快速入口">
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

      <MyGroup />

      <section className="section-head" aria-labelledby="directory-title">
        <p className="eyebrow">公開型錄</p>
        <h2 id="directory-title" className="heading heading-lg">會員列表</h2>
        <p className="hint">公開顯示姓名、分會、公司、行業與資源名片欄；不含電話與信箱。可用分會或關鍵字篩選。</p>
      </section>

      <MemberDirectory />
    </main>
  );
}

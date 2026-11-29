import Link from "next/link";
import { MemberDirectory } from "../components/MemberDirectory";
import { PublicNav } from "../components/PublicNav";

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

      <section className="choices" style={{ display: "grid", gap: 12, marginBottom: 16 }}>
        <Link className="panel" href="/register" style={{ textDecoration: "none", color: "inherit" }}>
          <p className="kicker">會員</p>
          <h2 style={{ marginTop: 0 }}>登錄媒合資料</h2>
          <p className="hint">填姓名、分會、有的／想要的資源，送出後待主辦核准。</p>
        </Link>
        <Link
          className="panel"
          href="/match/match.html"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <p className="kicker">會員</p>
          <h2 style={{ marginTop: 0 }}>我的組別</h2>
          <p className="hint">用結果碼打開每一輪的桌子與同組夥伴。</p>
        </Link>
        <Link className="panel" href="/host" style={{ textDecoration: "none", color: "inherit" }}>
          <p className="kicker">主辦</p>
          <h2 style={{ marginTop: 0 }}>主辦入口</h2>
          <p className="hint">登入後管理名冊、待審申請與現場媒合設定。</p>
        </Link>
      </section>

      <section className="panel" style={{ marginBottom: 16 }}>
        <p className="kicker">公開名單</p>
        <h2 style={{ marginTop: 0 }}>會員列表</h2>
        <p className="hint">直接公開顯示全部會員，也可再用分會或關鍵字快速篩選。</p>
      </section>

      <MemberDirectory />
    </main>
  );
}

import { HomeEntries } from "../components/HomeEntries";
import { MemberDirectory } from "../components/MemberDirectory";
import { MyGroup } from "../components/MyGroup";
import { PublicNav } from "../components/PublicNav";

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

      <HomeEntries />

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

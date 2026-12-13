import Link from "next/link";
import { HostGate } from "../../components/HostGate";
import { HostNav } from "../../components/HostNav";
import { HostSubmissions } from "../../components/HostSubmissions";

export default function HostHomePage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI · 主辦</p>
          <h1 className="heading heading-xl">主辦入口</h1>
          <p className="lead lead-sm sub">登入後才能管理名單、匯入與媒合設定。</p>
        </div>
        <HostNav current="home" />
      </header>
      <HostGate>
        <div className="grid" style={{ gap: 12 }}>
          <HostSubmissions />
          <div className="grid two">
            <Link className="card card-interactive" href="/host/members">
              <p className="eyebrow">後台</p>
              <h2 className="heading heading-sm">會員管理</h2>
              <p className="hint">新增、編輯、停用、匯出。</p>
            </Link>
            <Link className="card card-interactive" href="/host/import">
              <p className="eyebrow">後台</p>
              <h2 className="heading heading-sm">匯入名單</h2>
              <p className="hint">上傳 CSV 批次匯入。</p>
            </Link>
            <Link className="card card-interactive" href="/host/checkin">
              <p className="eyebrow">現場</p>
              <h2 className="heading heading-sm">現場報到</h2>
              <p className="hint">網路已報名的人到場後在這裡勾選。沒報到不會進媒合。</p>
            </Link>
            <Link className="card card-interactive" href="/host/match">
              <p className="eyebrow">現場</p>
              <h2 className="heading heading-sm">現場媒合</h2>
              <p className="hint">名單載入、媒合結果、排行榜分頁操作；載入已報到名單或打開目前配對。</p>
            </Link>
          </div>
        </div>
      </HostGate>
    </main>
  );
}

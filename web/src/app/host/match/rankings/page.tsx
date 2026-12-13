import { HostGate } from "../../../../components/HostGate";
import { HostMatchPanel } from "../../../../components/HostMatchPanel";
import { HostMatchSubNav } from "../../../../components/HostMatchSubNav";
import { HostNav } from "../../../../components/HostNav";

export default function HostMatchRankingsPage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI · 主辦</p>
          <h1 className="heading heading-xl">排行榜</h1>
          <p className="lead lead-sm sub">人脈／商機／約121排名與各會員填答總覽。</p>
        </div>
        <HostNav current="match" />
      </header>
      <HostGate>
        <div className="grid" style={{ gap: 12 }}>
          <HostMatchSubNav current="rankings" />
          <HostMatchPanel page="rankings" />
        </div>
      </HostGate>
    </main>
  );
}

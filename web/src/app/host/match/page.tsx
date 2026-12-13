import { HostEventsPanel } from "../../../components/HostEventsPanel";
import { HostGate } from "../../../components/HostGate";
import { HostMatchPanel } from "../../../components/HostMatchPanel";
import { HostNav } from "../../../components/HostNav";

export default function HostMatchPage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI · 主辦</p>
          <h1 className="heading heading-xl">媒合設定</h1>
          <p className="lead lead-sm sub">目前自動帶入開啟中的場次；只帶現場已報到的人進分組。網路已報名但還沒報到的人不會進去。</p>
        </div>
        <HostNav current="match" />
      </header>
      <HostGate>
        <div className="grid" style={{ gap: 12 }}>
          <HostEventsPanel />
          <HostMatchPanel />
        </div>
      </HostGate>
    </main>
  );
}

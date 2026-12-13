import { HostEventsPanel } from "../../../components/HostEventsPanel";
import { HostGate } from "../../../components/HostGate";
import { HostMatchPanel } from "../../../components/HostMatchPanel";
import { HostMatchSubNav } from "../../../components/HostMatchSubNav";
import { HostNav } from "../../../components/HostNav";

export default function HostMatchRosterPage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI · 主辦</p>
          <h1 className="heading heading-xl">名單載入</h1>
          <p className="lead lead-sm sub">載入已報到名單、設定每組人數與輪次。分組結果與排行榜請用上方分頁切換。</p>
        </div>
        <HostNav current="match" />
      </header>
      <HostGate>
        <div className="grid" style={{ gap: 12 }}>
          <HostMatchSubNav current="roster" />
          <HostEventsPanel />
          <HostMatchPanel page="roster" />
        </div>
      </HostGate>
    </main>
  );
}

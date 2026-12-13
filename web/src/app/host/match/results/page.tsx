import { HostGate } from "../../../../components/HostGate";
import { HostMatchPanel } from "../../../../components/HostMatchPanel";
import { HostMatchSubNav } from "../../../../components/HostMatchSubNav";
import { HostNav } from "../../../../components/HostNav";

export default function HostMatchResultsPage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI · 主辦</p>
          <h1 className="heading heading-xl">媒合結果</h1>
          <p className="lead lead-sm sub">查看與調整目前場次分組；可手動寫組別，不必重跑媒合。</p>
        </div>
        <HostNav current="match" />
      </header>
      <HostGate>
        <div className="grid" style={{ gap: 12 }}>
          <HostMatchSubNav current="results" />
          <HostMatchPanel page="results" />
        </div>
      </HostGate>
    </main>
  );
}

import { HostCheckinPanel } from "../../../components/HostCheckinPanel";
import { HostGate } from "../../../components/HostGate";
import { HostNav } from "../../../components/HostNav";

export default function HostCheckinPage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI · 主辦</p>
          <h1 className="heading heading-xl">現場報到</h1>
          <p className="lead lead-sm sub">網路已報名的人，到場後在這裡勾選。媒合只帶已報到的人。</p>
        </div>
        <HostNav current="checkin" />
      </header>
      <HostGate>
        <HostCheckinPanel />
      </HostGate>
    </main>
  );
}

import Link from "next/link";

export function HostNav({ current }: { current: "home" | "members" | "import" | "checkin" | "match" }) {
  return (
    <div className="actions app-nav">
      <nav className="segmented" aria-label="主辦選單">
        <Link className="segmented-item" href="/host" aria-current={current === "home" ? "page" : undefined}>
          主辦首頁
        </Link>
        <Link className="segmented-item" href="/host/members" aria-current={current === "members" ? "page" : undefined}>
          會員管理
        </Link>
        <Link className="segmented-item" href="/host/checkin" aria-current={current === "checkin" ? "page" : undefined}>
          現場報到
        </Link>
        <Link className="segmented-item" href="/host/import" aria-current={current === "import" ? "page" : undefined}>
          匯入名單
        </Link>
        <Link className="segmented-item" href="/host/match" aria-current={current === "match" ? "page" : undefined}>
          現場媒合
        </Link>
      </nav>
      <Link href="/" className="btn btn-quiet btn-sm">
        回訪客前台
      </Link>
    </div>
  );
}

import Link from "next/link";

export function PublicNav({ current }: { current: "home" | "register" }) {
  return (
    <div className="actions app-nav">
      <nav className="segmented" aria-label="訪客選單">
        <Link className="segmented-item" href="/" aria-current={current === "home" ? "page" : undefined}>
          訪客首頁
        </Link>
        <Link className="segmented-item" href="/register" aria-current={current === "register" ? "page" : undefined}>
          登錄媒合資料
        </Link>
      </nav>
      <Link href="/host" className="btn">
        主辦入口
      </Link>
    </div>
  );
}

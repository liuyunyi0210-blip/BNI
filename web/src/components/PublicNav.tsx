"use client";

import Link from "next/link";
import { useDeviceBound } from "./useDeviceBound";

export function PublicNav({ current }: { current: "home" | "register" }) {
  const { bound, ready } = useDeviceBound();
  const hideGuestEntries = ready && bound;

  return (
    <div className="actions app-nav">
      <nav className="segmented" aria-label="訪客選單">
        <Link className="segmented-item" href="/" aria-current={current === "home" ? "page" : undefined}>
          訪客首頁
        </Link>
        {!hideGuestEntries ? (
          <Link
            className="segmented-item"
            href="/register"
            aria-current={current === "register" ? "page" : undefined}
          >
            登錄媒合資料
          </Link>
        ) : null}
      </nav>
      {!hideGuestEntries ? (
        <Link href="/host" className="btn">
          主辦入口
        </Link>
      ) : null}
    </div>
  );
}

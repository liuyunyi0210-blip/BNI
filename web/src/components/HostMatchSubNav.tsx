import Link from "next/link";

const ITEMS = [
  { href: "/host/match", id: "roster" as const, label: "名單載入" },
  { href: "/host/match/results", id: "results" as const, label: "媒合結果" },
  { href: "/host/match/rankings", id: "rankings" as const, label: "排行榜" },
];

export function HostMatchSubNav({ current }: { current: "roster" | "results" | "rankings" }) {
  return (
    <nav className="segmented" aria-label="媒合分頁">
      {ITEMS.map((item) => (
        <Link
          key={item.id}
          className="segmented-item"
          href={item.href}
          aria-current={current === item.id ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

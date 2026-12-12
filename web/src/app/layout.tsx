import type { Metadata } from "next";
import "@master/ui/base.css";
import "@master/ui/standalone.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "會員媒合系統",
    template: "%s · 會員媒合系統",
  },
  description: "BNI 會員媒合系統：登錄資源、公開型錄與現場分組媒合",
  applicationName: "會員媒合系統",
  openGraph: {
    title: "會員媒合系統",
    description: "BNI 會員媒合系統：登錄資源、公開型錄與現場分組媒合",
    siteName: "會員媒合系統",
    locale: "zh_TW",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "會員媒合系統",
    description: "BNI 會員媒合系統：登錄資源、公開型錄與現場分組媒合",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant" data-theme="light">
      <body>{children}</body>
    </html>
  );
}

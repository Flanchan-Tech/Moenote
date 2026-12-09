import type { Metadata, Viewport } from "next";
import "./tokens.css";
import "./app.css";
import "./components.css";
import "./screens.css";
import "./next.css";
import { StoreProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: {
    default: "萌记 Moenote",
    template: "%s · 萌记 Moenote",
  },
  description: "一本会认真收藏日常的看板娘笔记。",
  applicationName: "萌记 Moenote",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "萌记 Moenote",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-180.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#2e8b7e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="zh-CN"
      data-theme="light"
      data-accent="teal"
      data-preset="moe"
      data-scene="dawn"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body>
        <PwaRegister />
        <StoreProvider>
          <AppShell>
            <div className="app-root">{children}</div>
          </AppShell>
        </StoreProvider>
      </body>
    </html>
  );
}

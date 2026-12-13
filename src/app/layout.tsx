import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PILA-SPACE",
  description: "B2B Pilates Space Optimizer",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
};

// 홈 화면 설치 안내 팝업 (public/install-popup.js)
const installPopupConfig = {
  appName: "PILA-SPACE",
  icon: "/icon-192.png",
  accent: "#111827",
  background: "#fff",
  text: "#14161c",
  subText: "#5b6170",
  border: "#e3e5ea",
  bottomOffset: 104, // 모바일 + 버튼 위
  storageKey: "pila-space-install-popup-dismissed",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Providers>{children}</Providers>
        <Script id="install-popup-config" strategy="beforeInteractive">
          {`window.InstallPopupConfig = ${JSON.stringify(installPopupConfig)};`}
        </Script>
        <Script src="/install-popup.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}

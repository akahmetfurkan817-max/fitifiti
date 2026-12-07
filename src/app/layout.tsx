import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fıtı Fıtı Kurye — Kurye ve Teslimat Yönetim Sistemi",
  description:
    "Fıtı Fıtı Kurye mobil öncelikli kurye uygulaması ve canlı operasyon paneli.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0D47A1",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="antialiased">{children}</body>
    </html>
  );
}

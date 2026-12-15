import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Geliyaa Kurye — Kurye ve Teslimat Hizmetleri",
  description:
    "Geliyaa Kurye mobil öncelikli kurye uygulaması, HesapKurye / POS entegrasyonu ve canlı operasyon paneli.",
  manifest: "/manifest.json",
  icons: {
    icon: "/geliyaa-logo.jpg",
    apple: "/geliyaa-logo.jpg",
  },
};

export const viewport: Viewport = {
  themeColor: "#1B3B2B",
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

import type { Metadata, Viewport } from "next";
import { PanelServiceWorker } from "@/components/panel-service-worker";
import { PanelTheme } from "@/components/panel-theme";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: "Portal da 3ª CIA PV — 6º BBM",
  description:
    "Ferramentas de prevenção, georreferenciamento, métricas e apoio às vistorias da 3ª Companhia de Prevenção do 6º BBM.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "3ª CIA PV", statusBarStyle: "default" },
  icons: {
    apple: "/icons/apple-touch-icon.png",
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="antialiased"><PanelTheme><PanelServiceWorker />{children}</PanelTheme></body>
    </html>
  );
}

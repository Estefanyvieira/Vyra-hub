
import type { Metadata, Viewport } from "next";
import "../styles.css";
import MobileAdminMenu from "./components/mobile-admin-menu";
import PwaRegister from "./components/pwa-register";

export const viewport: Viewport = { width: "device-width", initialScale: 1 };\n\nexport const metadata: Metadata = {
  title: "VYRA HUB | VYRA Mídia",
  description: "Central de relacionamento e gestão de projetos da VYRA Mídia.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "VYRA HUB" },
  icons: { icon: [{ url: "/icons/vyra-192.svg", type: "image/svg+xml" }], apple: [{ url: "/icons/vyra-192.svg", type: "image/svg+xml" }] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body><PwaRegister /><MobileAdminMenu />{children}</body>
    </html>
  );
}

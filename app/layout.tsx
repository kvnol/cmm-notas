import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { AvisoSeguranca } from "@/components/AvisoSeguranca";
import { ConsentAnalytics } from "@/components/ConsentAnalytics";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { InstalarAppProvider } from "@/components/InstalarApp";
import { ModoRandom } from "@/components/ModoRandom";
import { BottomNav } from "@/components/BottomNav";
import { OfflineSync } from "@/components/OfflineSync";
import { PageTransition } from "@/components/PageTransition";
import { PresenceProvider } from "@/components/PresenceProvider";
import { Rodape } from "@/components/Rodape";
import { PodcastPlayerProvider } from "@/components/PodcastPlayerProvider";
import { TemaAviso } from "@/components/TemaAviso";
import { TemaRoot } from "@/components/TemaRoot";
import { ToastProvider } from "@/components/Toast";
import { TEMA_BOOT_SCRIPT } from "@/lib/tema";
import "./globals.css";

const display = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Padrinhos CMM",
  description: "Notas do Crazy Metal Mind e dos padrinhos.",
  applicationName: "Padrinhos CMM",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Padrinhos CMM",
  },
  icons: {
    icon: [
      { url: "/logo.png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#C8102E",
  colorScheme: "light dark",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${display.variable} ${sans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_BOOT_SCRIPT }} />
        {/* Capas LCP — browser pede /_next/image; optimizer busca Deezer */}
        <link rel="preconnect" href="https://cdn-images.dzcdn.net" />
        <link rel="preconnect" href="https://e-cdns-images.dzcdn.net" />
        <link rel="dns-prefetch" href="https://cdn-images.dzcdn.net" />
      </head>
      <body>
        <GoogleAnalytics />
        <ConsentAnalytics />
        <TemaRoot />
        <ToastProvider>
          <AuthProvider>
            <PresenceProvider>
              <InstalarAppProvider>
                <PodcastPlayerProvider>
                  <OfflineSync />
                  <AvisoSeguranca />
                  <TemaAviso />
                  <PageTransition>{children}</PageTransition>
                  <Rodape />
                  <BottomNav />
                  <ModoRandom />
                </PodcastPlayerProvider>
              </InstalarAppProvider>
            </PresenceProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

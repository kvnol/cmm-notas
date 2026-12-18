import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { AvisoSeguranca } from "@/components/AvisoSeguranca";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { InstalarAppProvider } from "@/components/InstalarApp";
import { ModoRandom } from "@/components/ModoRandom";
import { OfflineSync } from "@/components/OfflineSync";
import { PresenceProvider } from "@/components/PresenceProvider";
import { Rodape } from "@/components/Rodape";
import { PodcastPlayerProvider } from "@/components/PodcastPlayerProvider";
import { ToastProvider } from "@/components/Toast";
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
  description:
    "Notas do podcast Crazy Metal Mind e dos padrinhos — capas, médias e votos.",
  applicationName: "Padrinhos CMM",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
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
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable}`}>
      <body>
        <GoogleAnalytics />
        <ToastProvider>
          <AuthProvider>
            <PresenceProvider>
              <InstalarAppProvider>
                <PodcastPlayerProvider>
                  <OfflineSync />
                  <AvisoSeguranca />
                  <div className="flex min-h-0 flex-1 flex-col">{children}</div>
                  <Rodape />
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

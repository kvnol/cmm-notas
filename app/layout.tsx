import type { Metadata } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { AvisoSeguranca } from "@/components/AvisoSeguranca";
import { ModoRandom } from "@/components/ModoRandom";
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
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable}`}>
      <body>
        <ToastProvider>
          <AuthProvider>
            <AvisoSeguranca />
            {children}
            <ModoRandom />
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

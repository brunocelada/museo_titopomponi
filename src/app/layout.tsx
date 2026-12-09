import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import localFont from "next/font/local";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const modulaRound = localFont({
  src: "./fonts/ModulaRoundSansRegular.otf",
  variable: "--font-modula",
  display: "swap",
  weight: "400",
});

export const metadata: Metadata = {
  title: {
    default: "Museo Tito Pomponi",
    template: "%s | Museo Tito Pomponi",
  },
  description: "Preservando el Alma y la Forja de Mariano H. Alfonzo",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${modulaRound.variable} ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Header />
        <div className="flex-1">{children}</div>
        <Suspense fallback={<p>Cargando...</p>}>
          <Footer />
        </Suspense>
      </body>
    </html>
  );
}

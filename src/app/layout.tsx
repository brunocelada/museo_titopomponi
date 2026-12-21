import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { Geist, Geist_Mono } from "next/font/google";
import "swiper/css";
import "swiper/css/effect-fade";
import "./globals.css";
import { Suspense } from "react";
import localFont from "next/font/local";
import { siteUrl, isPreviewDeployment } from "@/lib/site";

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

const siteDescription =
  "Museo Tito Pomponi, ubicado en Mariano H. Alfonzo, partido de Pergamino, provincia de Buenos Aires. Conocé su historia, exposiciones, colecciones y actividades culturales.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  title: {
    default: "Museo Tito Pomponi",
    template: "%s | Museo Tito Pomponi",
  },

  description: siteDescription,

  applicationName: "Museo Tito Pomponi",

  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Museo Tito Pomponi",
    title: "Museo Tito Pomponi",
    description: siteDescription,
    images: [
      {
        url: "/images/social/museo-tito-pomponi.jpg",
        width: 1200,
        height: 630,
        alt: "Museo Tito Pomponi",
      },
    ],
  },

  twitter: {
    title: "Museo Tito Pomponi",
    description: siteDescription,
    card: "summary_large_image",
    images: ["/images/social/museo-tito-pomponi.jpg"],
  },

  robots: {
    index: !isPreviewDeployment,
    follow: !isPreviewDeployment,
    googleBot: {
      index: !isPreviewDeployment,
      follow: !isPreviewDeployment,
      "max-image-preview": "large",
    },
  },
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

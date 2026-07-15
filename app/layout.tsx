import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { siteUrl } from "./site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const description =
  "Play a free 3D penalty shootout game in your browser — no download, no sign-up. " +
  "Drag to bend shots past world-class keepers, dive to make saves, and take on " +
  "friends in online 1v1 or pass-and-play duels.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Penalty Shootout Arena — Free Online 3D Penalty Kick Game",
  description,
  applicationName: "Penalty Shootout Arena",
  keywords: [
    "penalty shootout game",
    "penalty kick game",
    "free soccer game",
    "football game online",
    "3D browser game",
    "penalty game no download",
    "online 1v1 soccer",
    "goalkeeper game",
  ],
  category: "game",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Penalty Shootout",
  },
  openGraph: {
    title: "Penalty Shootout Arena — Free Online 3D Penalty Kick Game",
    description:
      "Pick your legend, read the keeper, hold your nerve. A physics-driven 3D penalty shootout in the browser — solo vs AI or live online 1v1.",
    type: "website",
    url: "/",
    siteName: "Penalty Shootout Arena",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Penalty Shootout Arena — Free Online 3D Penalty Kick Game",
    description:
      "Pick your legend, read the keeper, hold your nerve. A physics-driven 3D penalty shootout in the browser.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a1526",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

// schema.org markup for rich results and AI-search crawlers.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "Penalty Shootout Arena",
      url: siteUrl,
      inLanguage: "en",
    },
    {
      "@type": "VideoGame",
      "@id": `${siteUrl}/#game`,
      name: "Penalty Shootout Arena",
      url: siteUrl,
      image: `${siteUrl}/opengraph-image`,
      description,
      genre: ["Sports", "Football", "Soccer"],
      gamePlatform: "Web browser",
      playMode: ["SinglePlayer", "MultiPlayer"],
      applicationCategory: "Game",
      operatingSystem: "Any",
      inLanguage: "en",
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* suppressHydrationWarning: browser extensions (e.g. ColorZilla's
          cz-shortcut-listen) mutate <body> before hydration. */}
      <body className="min-h-full overflow-hidden bg-black" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}

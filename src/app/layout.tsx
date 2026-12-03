import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Overpass, Overpass_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/site/theme-provider";
import { SiteNav } from "@/components/site/site-nav";
import { Suspense } from "react";
import { RouteSign } from "@/components/site/route-sign";
import { ArrivalSign } from "@/components/site/arrival-sign";
import { INTRO_GATE_SCRIPT } from "@/components/home/intro-gate";
import { DEFAULT_HERO } from "@/components/home/heroes/choice";
import { SiteFooter } from "@/components/site/site-footer";
import { ScrollToTop } from "@/components/site/scroll-to-top";
import { JsonLd } from "@/components/ui/json-ld";
import { organization } from "@/lib/seo/jsonld";
import { siteDescription, siteName, siteUrl, siteNoindex } from "@/lib/seo/site";

const overpass = Overpass({
  variable: "--font-overpass",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

const overpassMono = Overpass_Mono({
  variable: "--font-overpass-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s · ${siteName}` },
  description: siteDescription,
  applicationName: siteName,
  openGraph: { siteName, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
  ...(siteNoindex ? { robots: { index: false, follow: false } } : {}),
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: "#0c0d0f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${overpass.variable} ${overpassMono.variable} ${barlow.variable}`}
    >
      <body className="flex min-h-dvh flex-col bg-bg font-sans text-ink">
        {/*
          Home intro gate: on a direct load of the home page, decides before anything paints whether the
          intro overlay shows (sets <html data-hero-intro>). Lives in the root layout because the layout is
          never re-rendered on client navigation, so React never meets this script on the client.
          Client navigation to the home page is handled inside HeroIntro. See hero-intro.tsx.
        */}
        {/* Only the 3D hero has an intro overlay; the canvas heroes need no gate. */}
        {DEFAULT_HERO === "3d" ? (
          <script dangerouslySetInnerHTML={{ __html: `if(location.pathname==="/"){${INTRO_GATE_SCRIPT}}` }} />
        ) : null}
        <ThemeProvider>
          <a href="#main" className="skip-link">
            Skip to main content
          </a>
          <SiteNav />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <ScrollToTop />
          <Suspense fallback={null}>
            <RouteSign />
          </Suspense>
          <ArrivalSign />
        </ThemeProvider>
        <JsonLd data={organization()} />
      </body>
    </html>
  );
}

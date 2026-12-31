import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Fraunces, Sora, IBM_Plex_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { LiveAnnouncerProvider } from "@/components/a11y/LiveAnnouncer";
import { SkipToContent } from "@/components/a11y/SkipToContent";
import { AbilityProvider } from "@/components/auth/AbilityProvider";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { JsonLd } from "@/components/seo/JsonLd";
import { ServerStatusBanner } from "@/components/server-status-banner";
import { FrontendAnalytics } from "@/components/ops/FrontendAnalytics";
import { CookieBanner } from "@/components/privacy/CookieBanner";
import { NavigationProgress } from "@/components/routing/NavigationProgress";
import { ControlFeedback } from "@/components/ui/control-feedback";
import { ScrollToTopLazy } from "@/components/scroll-to-top-lazy";
import { StyledComponentsRegistry } from "@/components/styled/registry";
import { FestiveAppearanceProvider } from "@/components/theme/festive-appearance";
import { FestiveSeason } from "@/components/theme/festive-season";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { getCachedSiteAppearance } from "@/lib/theme/appearance";
import { SileoToaster } from "@/components/toast/SileoToaster";
import { libraryJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, getSiteUrl, siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display-family",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  display: "swap",
  preload: true,
});

const body = Sora({
  variable: "--font-body-family",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: true,
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono-family",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: siteConfig.name,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: [...siteConfig.keywords],
  authors: [{ name: siteConfig.name, url: siteConfig.schoolUrl }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  category: "education",
  classification: "Školský katalóg kníh",
  appleWebApp: {
    capable: true,
    title: siteConfig.shortName,
    statusBarStyle: "default",
  },
  referrer: "origin-when-cross-origin",
  alternates: {
    canonical: "/",
    languages: {
      sk: "/",
      en: "/en",
    },
  },
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    url: absoluteUrl("/"),
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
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
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-icon", type: "image/png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  other: {
    "geo.region": "SK-PV",
    "geo.placename": siteConfig.city,
    copyright: `© SPST Bardejov · ${siteConfig.name}`,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3ea" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1a24" },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const appearance = await getCachedSiteAppearance();
  const christmasThemeEnabled = appearance.christmasThemeEnabled;

  return (
    <html
      lang={siteConfig.language}
      suppressHydrationWarning
      className={cn(
        "h-full antialiased",
        display.variable,
        body.variable,
        mono.variable,
        christmasThemeEnabled && "christmas",
      )}
    >
      <body
        className="flex min-h-full flex-col overflow-x-hidden bg-paper text-ink"
        suppressHydrationWarning
      >
        <SkipToContent />
        <JsonLd data={[libraryJsonLd(), websiteJsonLd()]} />
        <StyledComponentsRegistry>
          <NuqsAdapter>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              <AuthProvider>
                <AbilityProvider>
                  <FestiveAppearanceProvider
                    initialEnabled={christmasThemeEnabled}
                  >
                    <LiveAnnouncerProvider>
                      <NavigationProgress />
                      <ControlFeedback />
                      <Suspense fallback={null}>
                        <FrontendAnalytics />
                      </Suspense>
                      <ServerStatusBanner />
                      {children}
                      <FestiveSeason />
                      <ScrollToTopLazy />
                      <SileoToaster />
                      <CookieBanner />
                    </LiveAnnouncerProvider>
                  </FestiveAppearanceProvider>
                </AbilityProvider>
              </AuthProvider>
            </ThemeProvider>
          </NuqsAdapter>
        </StyledComponentsRegistry>
      </body>
    </html>
  );
}

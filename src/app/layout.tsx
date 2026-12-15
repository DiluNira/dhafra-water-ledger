import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import "./globals.css";
import { AppStateProvider } from "@/context/AppStateContext";
import AppShell from "@/components/AppShell";

const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap";

const FONT_VARS = {
  "--font-plus-jakarta-sans": "'Plus Jakarta Sans', system-ui, sans-serif",
  "--font-ibm-plex-sans-arabic":
    "'IBM Plex Sans Arabic', system-ui, sans-serif",
  "--font-ibm-plex-mono":
    "'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace",
} as CSSProperties;

export const metadata: Metadata = {
  title: "Dhafra Water Ledger — سجل مياه الظفرة",
  description:
    "Zero-hardware WhatsApp Business irrigation & salinity assistant + Farm Owner Dashboard for Al Dhafra's date palm farms.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      {
        url: "/logos/dhafra-water-ledger-logo-light.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/logos/dhafra-water-ledger-logo-dark.png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F9FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1512" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('dhafra-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning style={FONT_VARS}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href={GOOGLE_FONTS_URL} />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <link
          rel="icon"
          type="image/png"
          href="/logos/dhafra-water-ledger-logo-light.png"
          media="(prefers-color-scheme: light)"
        />
        <link
          rel="icon"
          type="image/png"
          href="/logos/dhafra-water-ledger-logo-dark.png"
          media="(prefers-color-scheme: dark)"
        />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans text-[var(--ink-primary)] antialiased">
        <AppStateProvider>
          <AppShell>{children}</AppShell>
        </AppStateProvider>
      </body>
    </html>
  );
}

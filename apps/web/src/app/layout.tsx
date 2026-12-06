import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { SessionProvider } from "@/lib/session-context";
import "leaflet/dist/leaflet.css";
import "./globals.css";

// Self-hosted (SIL Open Font License) so builds never depend on Google Fonts.
const display = localFont({
  src: "../fonts/bagel-fat-one.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-display",
  display: "swap",
  fallback: ["ui-serif", "cursive"],
});

const sans = localFont({
  src: "../fonts/dm-sans.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: "nestly · find a flatmate who fits how you live",
  description:
    "nestly matches flatmates and rooms on living preferences only: budget, location, dates and lifestyle habits. Verified people, no protected-characteristic matching.",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "64x64" },
      { url: "/nestly-mark.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return (
    // The boot script adds `js` / `intro-pending` to <html> before hydration.
    <html
      lang="en"
      className={`${display.variable} ${sans.variable}`}
      suppressHydrationWarning
    >
      <body>
        {/*
          Runs before first paint. `js` gates the scroll-reveal hidden state, so
          content is never invisible without JavaScript. `intro-pending` decides
          — in the browser, before anything is painted — whether the landing
          title card should play, which is why repeat visits never flash it.
        */}
        <Script id="nestly-boot" strategy="beforeInteractive">
          {`(function(){var d=document.documentElement;d.classList.add("js");try{var seen=sessionStorage.getItem("nestly.intro.v1")==="1";var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(!seen&&!reduce&&location.pathname==="/"){d.classList.add("intro-pending");sessionStorage.setItem("nestly.intro.v1","1");}}catch(e){}})();`}
        </Script>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
        >
          Skip to content
        </a>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}

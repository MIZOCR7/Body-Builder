import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Coach } from "@/components/Coach";
import { Pwa } from "@/components/Pwa";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const space = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "GYM COMPANION — Your personal training dashboard",
  description:
    "A safe, beginner-friendly workout companion with gym and home plans, real instructional videos, and progress tracking.",
  applicationName: "Gym Companion",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Gym Companion" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#070809",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${space.variable}`}>
      <body className="min-h-screen antialiased">
        <Nav />
        <Pwa />
        <main className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 sm:pt-6 md:pb-16">
          {children}
        </main>
        <footer className="border-t border-line/70 pb-8 pt-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-1.5 px-4 text-xs text-muted sm:px-6">
            <p className="display text-sm text-text">GYM COMPANION</p>
            <p>Train with a qualified coach when you try new resistance exercises. Not medical advice.</p>
            <p>© {new Date().getFullYear()} Gym Companion · videos keep their channel attribution.</p>
          </div>
        </footer>
        <Coach />
      </body>
    </html>
  );
}

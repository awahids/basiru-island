import type { Metadata, Viewport } from "next";
import "@fontsource/jersey-10/latin-400.css";
import "./globals.css";

export const metadata: Metadata = { title: "Basiru Island", description: "Mind an island, light the old lantern, and build together: today yours, tomorrow someone else's.", manifest: "/manifest.webmanifest", appleWebApp: { capable: true, title: "Basiru", statusBarStyle: "black-translucent" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1b6482" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

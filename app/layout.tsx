import type { Metadata, Viewport } from "next";
import "@fontsource/jersey-10/latin-400.css";
import "./globals.css";

export const metadata: Metadata = { title: "Pixel Island", description: "An explorable isometric pixel-art island." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1b6482" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

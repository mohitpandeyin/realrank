import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "@/styles/globals.css";
import { indexingEnabled } from "@/config/indexing";

export const metadata: Metadata = {
  title: {
    default: "Realrank",
    template: "%s | Realrank",
  },
  description: "The real estate discovery index of companies and marketers.",
  applicationName: "Realrank",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  robots: indexingEnabled() ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#20201e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}

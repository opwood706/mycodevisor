import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { RemoteNav } from "@/components/remote-nav";
import { SiteHeader } from "@/components/site-header";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });

export const metadata: Metadata = {
  title: "mycodevisor",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={geist.variable}>
      <body>
        <SiteHeader />
        <RemoteNav />
        {children}
      </body>
    </html>
  );
}

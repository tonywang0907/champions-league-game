import type { Metadata } from "next";
import { Chakra_Petch, Teko } from "next/font/google";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

const teko = Teko({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-outfit",
});

const chakra = Chakra_Petch({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-dm",
});

export const metadata: Metadata = {
  title: "UCL Draft · Champions League Draft Game",
  description:
    "Draft a Champions League side from random clubs and seasons, then win the whole tournament.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`theme-app ${teko.variable} ${chakra.variable} h-full`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "BizBrain AI — Understand your business",
    template: "%s | BizBrain AI",
  },
  description:
    "Investigate business questions with AI, inspect the source records, and save your findings. A full-stack portfolio project built with Next.js, Python, FastAPI, and LangGraph.",
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

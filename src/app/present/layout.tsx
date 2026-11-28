import type { Metadata } from "next";

/** Präsentationsseiten sind privat (Team-Cookie) und werden nie indexiert. */
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function PresentLayout({ children }: { children: React.ReactNode }) {
  return children;
}

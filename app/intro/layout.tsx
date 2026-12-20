import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Intro",
  description: "Intro video — Aryan Rastogi.",
  alternates: { canonical: "https://www.aryy.in/intro" },
}

export default function IntroLayout({ children }: { children: React.ReactNode }) {
  return children
}

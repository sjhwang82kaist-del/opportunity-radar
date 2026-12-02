import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "공고 레이더 · Opportunity Radar",
  description: "KAIST MLAI의 연구지원·GPU·인턴·채용 공고를 발견하고 학생 배정과 지원 준비를 관리하는 한영 작업공간",
  metadataBase: new URL("https://kaist-lab-grant-radar.sungju.chatgpt.site"),
  openGraph: {
    title: "공고 레이더",
    siteName: "공고 레이더 · Opportunity Radar",
    description: "연구지원·GPU·인턴·채용 공고를 모으고, 관련 논문·담당 학생·지원 준비를 한곳에서 관리하세요.",
    type: "website",
    locale: "ko_KR",
    alternateLocale: ["en_US"],
    url: "https://kaist-lab-grant-radar.sungju.chatgpt.site/",
  },
  twitter: {
    card: "summary",
    title: "공고 레이더",
    description: "연구지원·GPU·인턴·채용 기회와 지원 준비를 한곳에서.",
  },
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="ko"><body>{children}</body></html>;
}

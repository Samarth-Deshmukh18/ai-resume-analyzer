import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "AI Resume Analyzer",
    template: "%s | AI Resume Analyzer",
  },

  description:
    "Analyze your resume, discover strengths and weaknesses, receive AI-powered improvement suggestions, and match your skills with job descriptions.",

  applicationName: "AI Resume Analyzer",

  keywords: [
    "AI Resume Analyzer",
    "Resume Analysis",
    "ATS Resume Checker",
    "Job Matching",
    "Resume Feedback",
    "Skill Gap Analysis",
    "Career Development",
  ],

  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
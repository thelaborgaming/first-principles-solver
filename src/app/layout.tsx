import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/workflow/ThemeToggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "First Principles Solver",
  description: "Work a problem from verified facts to an action plan.",
  referrer: "no-referrer",
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F5EF" },
    { media: "(prefers-color-scheme: dark)", color: "#1D2422" },
  ],
};

// Runs before first paint so the page never flashes the wrong theme.
const themeScript = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}
if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
document.documentElement.dataset.theme=t})()`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:block focus:p-4">Skip to content</a>
        <div className="mx-auto w-full max-w-3xl px-4 pb-16 sm:px-8">
          <header className="flex justify-end py-4 print:hidden"><ThemeToggle /></header>
          <main id="main">{children}</main>
        </div>
      </body>
    </html>
  );
}

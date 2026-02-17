import "./globals.css";

import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "rde-mvp",
  description: "MVP scaffold for RDE built with Next.js and Prisma"
};

type RootLayoutProps = {
  children: ReactNode;
};

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body>
        <header className="app-header">
          <h1>RDE MVP</h1>
          <nav>
            <Link href="/programs">Programs</Link>
            <Link href="/projects">Projects</Link>
          </nav>
        </header>
        <main className="app-content">{children}</main>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Project Napoleon MVP",
  description: "Experimental AI battle simulator with LLM commanders and autonomous agents."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body data-theme="dark">{children}</body>
    </html>
  );
}

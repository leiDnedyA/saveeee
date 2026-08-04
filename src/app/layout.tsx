import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Saveeee",
  description: "Save money. Get treats from your friends.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Client Growth Portal",
  description: "Organic growth management portal for digital agency clients.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

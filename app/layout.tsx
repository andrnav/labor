import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Laboratorijos sistema",
  description: "Nuotraukų gamybos sandėlio apskaita su QR kodų skenavimu",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="lt">
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}

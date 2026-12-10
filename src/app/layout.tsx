import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dhafra Water Ledger — سجل مياه الظفرة",
  description:
    "Zero-hardware WhatsApp Business irrigation & salinity assistant + Farm Owner Dashboard for Al Dhafra's 7,513 date palm farms.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#f7f9f9] text-[#111827] flex flex-col">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ToastProvider } from "@/components/Toast";
import { Brand } from "@/components/brand";

export const metadata: Metadata = {
  title: "360view — Short-stay management for agencies",
  description: "Manage properties, 360° tours, bookings, pricing and branding for your short-stay agency.",
};

export default function RootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          <Brand color="#0ea5e9" />
          <SiteHeader />
          <main className="flex-grow">{children}</main>
          <SiteFooter />
        </ToastProvider>
      </body>
    </html>
  );
}

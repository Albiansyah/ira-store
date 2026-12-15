import "./globals.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/react";
import { CartProvider } from "@/context/CartContext";
import { SupportBubble } from "@/components/StoreSupport";
import CartPanel from "@/components/CartPanel";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AffiliateTracker from "@/components/AffiliateTracker";

export const metadata: Metadata = {
  title: { default: "iStore.com | Katalog produk digital", template: "%s | iStore.com" },
  description: "Belanja akun, e-book, template, pulsa, produk AI, dan langganan AI di iStore.com.",
  applicationName: "iStore.com",
  icons: { icon: "/istore-mark.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <Suspense fallback={null}><AffiliateTracker /></Suspense>
        <CartProvider>
          <Header />
          <div className="ist-content">{children}</div>
          <Footer />
          <SupportBubble />
          <CartPanel />
        </CartProvider>
        <Analytics />
      </body>
    </html>
  );
}

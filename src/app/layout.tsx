import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Green Bells — Farm-to-Customer Pre-Order & Fulfillment Platform",
  description:
    "Direct farm-to-home fresh produce storefront, farmer catalog & fulfillment portal, and admin operations with Google Sheets sync.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${playfair.variable}`}>
      <body className="min-h-screen antialiased">
        <AppProvider>
          <Navbar />
          <main className="min-h-[72vh] pb-16">{children}</main>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}

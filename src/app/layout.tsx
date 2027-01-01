import type { Metadata } from "next";
import { Archivo, Public_Sans } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"] });
const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "Claim Form 2 | HI 191", template: "%s | Claim Form 2" },
  description: "HI 191 class project for encoding and managing PhilHealth Claim Form 2. Sample data only.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${archivo.variable} ${publicSans.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}

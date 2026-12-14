import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import { Toaster } from "sonner";
import "./globals.css";



export const metadata: Metadata = {
  title: "Mithra | Mağaza Finans Yönetimi",
  description: "Tüm Shopify mağazalarınız için gelir, gider ve kârlılık paneli.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body className="mithra" suppressHydrationWarning>
        {children}
        <Toaster theme="dark" richColors position="bottom-right" />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { ThemeToaster } from "@/components/theme-toaster";
import { DEFAULT_THEME, themeBootstrap } from "@/lib/themes";
import { LanguageProvider } from "@/components/language-provider";
import { glassBootstrap } from "@/lib/glass";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mithra | Mağaza Finans Yönetimi",
  description: "Tüm Shopify mağazalarınız için gelir, gider ve kârlılık paneli.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" data-theme={DEFAULT_THEME} data-glass="false" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap + ";" + glassBootstrap }}/></head>
      <body>
        <LanguageProvider>{children}<ThemeToaster/></LanguageProvider>
      </body>
    </html>
  );
}

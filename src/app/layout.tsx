import type { Metadata } from "next";
import { createTranslator, DEFAULT_LOCALE } from "@/core/i18n";
import { ToastProvider } from "@/core/ui/toast";
import "./globals.css";

const t = createTranslator(DEFAULT_LOCALE);

export const metadata: Metadata = {
  title: t("meta.title"),
  description: t("meta.description")
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={DEFAULT_LOCALE}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

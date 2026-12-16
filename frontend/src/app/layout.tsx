import type { Metadata } from "next";
import { Outfit, DM_Sans, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/lib/auth-client";
import { Toaster } from "@/components/ui/sonner";
import { AnchorSmoothScroll } from "@/components/anchor-smooth-scroll";
import "./globals.css";

// v6 "Forest & Ivory": Outfit (geometric display) for headings, page titles and
// prominent figures; DM Sans (quiet, legible) for body/UI; mono for reference
// codes. Noto Sans Arabic kept in the font stack fallback for RTL locales.
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin", "latin-ext"],
});

const dmSans = DM_Sans({
  variable: "--font-dmsans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Right-to-left locales: layouts use logical properties, so dir flips them. */
const RTL_LOCALES = new Set(["ar", "he", "fa", "ur"]);

export const metadata: Metadata = {
  title: {
    default: "Carevia — Care made simple",
    template: "%s | Carevia",
  },
  description:
    "Carevia — healthcare appointment booking. Des soins, en toute simplicité.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      dir={RTL_LOCALES.has(locale) ? "rtl" : "ltr"}
      suppressHydrationWarning
      className={`${outfit.variable} ${dmSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AnchorSmoothScroll />
        <div className="fluid-bg" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <NextIntlClientProvider locale={locale} messages={messages}>
            <AuthProvider>{children}</AuthProvider>
            <Toaster richColors position="top-right" />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

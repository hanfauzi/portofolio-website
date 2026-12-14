import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Analytics } from "@vercel/analytics/next";
import "../globals.css";
import { routing } from "@/i18n/routing";
import { LiveLocaleProvider } from "@/i18n/LiveLocale";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

// The preview image comes from ./opengraph-image.tsx (logo, name and "Portfolio").
export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: hasLocale(routing.locales, locale) ? locale : "en", namespace: "meta" });
  const title = t("title");
  const description = t("description");

  return {
    metadataBase: new URL("https://haniffauzi.vercel.app"),
    title,
    description,
    applicationName: "Hanif Fauzi Portfolio",
    authors: [{ name: "Muhammad Hanif Fauzi", url: "https://haniffauzi.vercel.app" }],
    keywords: ["Muhammad Hanif Fauzi", "Hanif Fauzi", "fullstack developer", "web developer", "portfolio"],
    alternates: {
      canonical: locale === "id" ? "/id" : "/",
      languages: { en: "/", id: "/id" },
    },
    openGraph: {
      type: "website",
      url: locale === "id" ? "/id" : "/",
      siteName: "Muhammad Hanif Fauzi",
      title,
      description,
      locale: locale === "id" ? "id_ID" : "en_US",
    },
    twitter: { card: "summary_large_image", title, description },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/favicon.svg", type: "image/svg+xml" },
      ],
      apple: "/apple-touch-icon.png",
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  // Lets every page under this layout render statically.
  setRequestLocale(locale);

  return (
    <html lang={locale}>
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) add attributes to <body> before hydration. */}
      <body className={jakarta.variable} suppressHydrationWarning>
        <LiveLocaleProvider initialLocale={locale}>{children}</LiveLocaleProvider>
        {/* Page views on the Vercel dashboard. Only active on Vercel deployments, silent in dev. */}
        <Analytics />
      </body>
    </html>
  );
}

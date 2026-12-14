import { setRequestLocale } from "next-intl/server";
import { Home } from "@/features/porto/Home";
import { display, mono } from "@/features/scroll-world/fonts";
import type { Locale } from "@/i18n/routing";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale as Locale);
  return <Home className={`${display.variable} ${mono.variable}`} />;
}

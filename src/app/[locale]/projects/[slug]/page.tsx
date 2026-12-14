import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { caseStudies, getCaseStudy } from "@/features/porto/case-studies";
import { CaseStudyView } from "@/features/porto/CaseStudyView";
import { display, mono } from "@/features/scroll-world/fonts";
import type { Locale } from "@/i18n/routing";
import "@/features/scroll-world/scroll-world.css";
import "./case-study.css";

type Props = { params: Promise<{ slug: string; locale: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return caseStudies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params;
  const study = getCaseStudy(slug, locale as Locale);
  if (!study) return {};
  return {
    title: `${study.name} | Muhammad Hanif Fauzi`,
    description: study.intro,
    alternates: {
      canonical: locale === "id" ? `/id/projects/${slug}` : `/projects/${slug}`,
      languages: { en: `/projects/${slug}`, id: `/id/projects/${slug}` },
    },
    openGraph: { title: `${study.name}: ${study.tagline}`, description: study.intro },
  };
}

export default async function CaseStudyPage({ params }: Props) {
  const { slug, locale } = await params;
  // The layout has already rejected unknown locales.
  setRequestLocale(locale as Locale);
  if (!getCaseStudy(slug, locale as Locale)) notFound();
  return <CaseStudyView slug={slug} className={`${display.variable} ${mono.variable}`} />;
}

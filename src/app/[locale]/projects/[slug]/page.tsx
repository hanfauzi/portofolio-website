import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { caseStudies, getCaseStudies, getCaseStudy } from "@/features/porto/case-studies";
import { profile } from "@/features/porto/profile";
import { FlightSwitch, HnfMark } from "@/features/scroll-world/parts";
import { PICK_FLIGHT_SCRIPT } from "@/features/scroll-world/flight";
import { display, mono } from "@/features/scroll-world/fonts";
import { Link } from "@/i18n/navigation";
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

function Arrow({ back = false, out = false }: { back?: boolean; out?: boolean }) {
  return (
    <svg className="cs-arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d={out ? "M5 11 11 5M6 5h5v5" : back ? "M13 8H3m4-4L3 8l4 4" : "M3 8h10M9 4l4 4-4 4"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// One leg of the story: a numbered waypoint label and title on the left, the content on the right.
function Leg({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="cs-leg">
      <div className="cs-leg-h">
        <span className="sw-mono">Leg {String(n).padStart(2, "0")}</span>
        <h2 className="cs-h2">{title}</h2>
      </div>
      <div className="cs-leg-b">{children}</div>
    </section>
  );
}

export default async function CaseStudyPage({ params }: Props) {
  const { slug, locale: rawLocale } = await params;
  // The layout has already rejected unknown locales.
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("caseStudy");

  const studies = getCaseStudies(locale);
  const study = getCaseStudy(slug, locale);
  if (!study) notFound();

  const index = studies.indexOf(study);
  const next = studies[(index + 1) % studies.length];
  const legs = [
    { title: t("why"), body: <Prose paras={study.problem} /> },
    {
      title: study.flow.title,
      body: (
        <ol className="cs-steps">
          {study.flow.steps.map((s, i) => (
            <li key={s}>
              <span className="sw-mono">Step {String(i + 1).padStart(2, "0")}</span>
              <p>{s}</p>
            </li>
          ))}
        </ol>
      ),
    },
    ...(study.features ? [{ title: t("whatItDoes"), body: <Notes items={study.features} grid /> }] : []),
    { title: t("hardParts"), body: <Notes items={study.hardParts} /> },
    { title: t("whatChanged"), body: <Prose paras={study.outcome} /> },
    {
      title: t("learned"),
      body: (
        <ul className="cs-lessons">
          {study.lessons.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ),
    },
  ];

  return (
    // Same day and night flight as the home page: the inline script applies the saved pick before the first paint.
    <div className={`sw-root cs ${display.variable} ${mono.variable}`} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: PICK_FLIGHT_SCRIPT }} />

      <header className="cs-bar">
        <Link href="/" className="sw-mark" aria-label="Hanif Fauzi, home">
          <HnfMark />
        </Link>
        <FlightSwitch />
      </header>

      <main className="cs-main">
        <Link href="/#work" className="cs-back sw-mono">
          <Arrow back />
          {t("allProjects")}
        </Link>

        <header className="cs-head">
          <div>
            <p className="sw-mono cs-tag">{study.tagline}</p>
            <h1 className="cs-h1">{study.name}</h1>
            <p className="cs-intro">{study.intro}</p>
            {study.links.length > 0 && (
              <div className="cs-links">
                {study.links.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="sw-mono">
                    {l.label}
                    <Arrow out />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="cs-logo" style={{ backgroundColor: study.logo.bg }}>
              <Image src={study.logo.src} alt={`${study.name} logo`} width={256} height={256} priority />
            </div>
            <dl className="cs-facts">
              {study.facts.map((f) => (
                <div key={f.label}>
                  <dt className="sw-mono">{f.label}</dt>
                  <dd className={f.label === "Status" ? "hot" : undefined}>{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </header>

        {legs.map((leg, i) => (
          <Leg key={leg.title} n={i + 1} title={leg.title}>
            {leg.body}
          </Leg>
        ))}

        {next.slug !== study.slug && (
          <Link href={`/projects/${next.slug}`} className="cs-next">
            <span>
              <span className="sw-mono">{t("nextStory")}</span>
              <span className="cs-next-n">{next.name}</span>
            </span>
            <Arrow />
          </Link>
        )}
      </main>

      <footer className="cs-foot sw-mono">
        <span>
          © {new Date().getFullYear()} {profile.name}
        </span>
        <Link href="/">Home</Link>
      </footer>
    </div>
  );
}

function Prose({ paras }: { paras: string[] }) {
  return (
    <div className="cs-prose">
      {paras.map((p) => (
        <p key={p.slice(0, 24)}>{p}</p>
      ))}
    </div>
  );
}

function Notes({ items, grid = false }: { items: { name: string; text: string }[]; grid?: boolean }) {
  return (
    <ul className={grid ? "cs-notes grid" : "cs-notes"}>
      {items.map((it) => (
        <li key={it.name}>
          <h3>{it.name}</h3>
          <p>{it.text}</p>
        </li>
      ))}
    </ul>
  );
}

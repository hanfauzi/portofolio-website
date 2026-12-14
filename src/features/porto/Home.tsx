"use client";

// The home page's content. A client component so the language switch can swap every word in place (see
// src/i18n/LiveLocale.tsx); the server still renders it once per language, so /id arrives in Indonesian.

import { useMemo, type CSSProperties, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ScrollWorld, Station, El, Split } from "@/features/scroll-world/ScrollWorld";
import {
  Bar,
  BriefcaseIcon,
  CargoPlane,
  DepartureBoard,
  CopyEmail,
  GradCapIcon,
  Jet,
  LaptopIcon,
  LawBookIcon,
  ProjectCard,
  ScrollCue,
  WorkOverlay,
  type ProjectView,
} from "@/features/scroll-world/parts";
import { profile } from "@/features/porto/profile";
import { getProjects } from "@/features/porto/data";
import { getCaseStudies } from "@/features/porto/case-studies";
import { stack } from "@/features/porto/stack";
import type { Locale } from "@/i18n/routing";

/* ---------- Content ---------- */

// The "Period" fact is left out of the overlay: the year is already on the card.
const PERIOD = ["Period", "Periode"];

function workFor(locale: Locale): ProjectView[] {
  const studies = getCaseStudies(locale);
  return getProjects(locale).map((p) => {
    const story = studies.find((c) => c.slug === p.story);
    return {
      name: p.name,
      tagline: p.tagline,
      year: p.year,
      summary: p.summary,
      intro: story?.intro,
      stack: p.stack,
      cover: p.logo ? { kind: "logo", src: p.logo.src, bg: p.logo.bg } : { kind: "image", src: p.image ?? "" },
      facts: story?.facts.filter((f) => !PERIOD.includes(f.label)) ?? [],
      flow: story?.flow,
      hardParts: story?.hardParts,
      links: p.links,
      story: story?.slug,
    };
  });
}

// Where each project card lands, its size and where the line passes it. Cards alternate sides.
const cardLayout = [
  { x: -0.22, y: -0.02, w: "clamp(260px,30vw,560px)", ar: "4/3", ax: 0.05, ay: 0.3 },
  { x: 0.21, y: 0.05, w: "clamp(260px,30vw,560px)", ar: "4/3", ax: -0.02, ay: -0.3 },
  { x: -0.18, y: 0, w: "clamp(280px,34vw,640px)", ar: "16/9", ax: 0.26, ay: 0.34 },
  { x: 0.19, y: -0.04, w: "clamp(280px,34vw,640px)", ar: "16/9", ax: 0, ay: 0.32 },
  { x: -0.24, y: 0.03, w: "clamp(230px,25vw,460px)", ar: "3/2", ax: 0.04, ay: -0.3 },
];

type Milestone = { year: string; label: string; text: string; icon: ReactNode; link?: { label: string; href: string } };

/* ---------- Page ---------- */

export function Home({ className }: { className: string }) {
  const locale = useLocale();
  const t = useTranslations("home");
  const tNav = useTranslations("nav");
  const work = useMemo(() => workFor(locale), [locale]);

  const milestones: Milestone[] = [
    { year: "2020", label: t("milestones.law.label"), text: t("milestones.law.text"), icon: <LawBookIcon label={t("milestones.law.icon")} /> },
    {
      year: "2024",
      label: t("milestones.graduate.label"),
      text: t("milestones.graduate.text"),
      icon: <GradCapIcon label={t("milestones.graduate.icon")} />,
    },
    {
      year: "2025",
      label: t("milestones.bootcamp.label"),
      text: t("milestones.bootcamp.text"),
      icon: <LaptopIcon label={t("milestones.bootcamp.icon")} />,
      link: { label: t("milestones.bootcamp.link"), href: profile.award },
    },
    { year: "2026", label: t("milestones.notch.label"), text: t("milestones.notch.text"), icon: <BriefcaseIcon label={t("milestones.notch.icon")} /> },
  ];

  const menu = (["about", "journey", "stack", "work", "contact"] as const).map((id) => ({ id, label: t(`menu.${id}`) }));

  return (
    <ScrollWorld className={className}>
      <Bar
        items={menu}
        sub={[
          { label: tNav("downloadCv"), href: profile.cv, external: true },
          { label: "GitHub", href: profile.github, external: true },
        ]}
      />

      {/* Hero */}
      <Station id="hero" label={t("menu.home")} gap={0} hold={0.45} anchor="0.455,0" mobileAnchor="0.46,-0.04">
        <El p="0,-0.06" drift="0,0.05">
          <Split as="h1" text="Hanif Fauzi" className="sw-d sw-hname intro" />
        </El>
        <El p="-0.31,0.34" mobileP="-0.02,0.24" z={-0.12} drift="-0.1,0.1">
          <div className="sw-hcap">
            <span className="sw-mono">Fullstack Developer</span>
            <p className="sw-lede">{t("heroLede")}</p>
          </div>
        </El>
        <El p="0.4,0.36" mobileP="0.2,0.38" z={-0.2}>
          <ScrollCue to="about" label={t("scrollCue")} />
        </El>
      </Station>

      {/* About */}
      <Station id="about" label={t("menu.about")} gap={3.2} hold={0.85} anchor="-0.06,-0.36" mobileAnchor="0.38,-0.36">
        <El p="-0.17,0" mobileP="0,-0.22" z={0.35} drift="-0.35,0.05" tilt={28}>
          {/* Hanif in six halftone poses; the scroll engine flips through them (data-pose), the ink follows the sky. */}
          <figure className="sw-me" data-pose="1" role="img" aria-label={profile.name}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <span
                key={i}
                className={`sw-pose p${i}`}
                style={{ "--m": `url(/scroll-world/hanif-pose-${i}.webp)`, "--mn": `url(/scroll-world/hanif-pose-${i}-night.webp)` } as CSSProperties}
              />
            ))}
          </figure>
        </El>
        <El p="0.15,-0.06" mobileP="0,0.2" z={-0.08} drift="0.3,0" tilt={-22}>
          <div className="sw-ab-txt">
            <span className="sw-mono">{t("aboutLabel")}</span>
            <Split as="h2" text={t("aboutTitle")} className="sw-d sw-ab-big" />
            <p className="sw-lede">{t("aboutText")}</p>
          </div>
        </El>
      </Station>

      {/* Journey title: the jet fills the outlined letters as it flies over them */}
      <Station id="journey" label={t("menu.journey")} gap={3} hold={0.5} anchor="0,0.3" mobileAnchor="-0.38,0.3">
        <El p="0,-0.06" mobileP="0,-0.08" drift="0,0.1">
          <Split as="h2" text={t("journeyTitle")} className="sw-d sw-jet-title">
            <span className="sw-trail" aria-hidden="true" />
            <span className="sw-jet" aria-hidden="true">
              <Jet />
            </span>
          </Split>
        </El>
        <El p="0.12,0.15" mobileP="0.05,0.12" z={-0.15} drift="0.1,0">
          <p className="sw-d sw-jr-sub">{t("journeySub")}</p>
        </El>
      </Station>

      {milestones.map((m, i) => {
        const left = i % 2 === 0;
        return (
          <Station key={m.year} label={t("menu.journey")} gap={1.35} hold={0.32} ease={0.55} anchor="0,0.3" mobileAnchor="-0.38,-0.03">
            <El p={`${left ? -0.2 : 0.2},-0.05`} mobileP="0.08,-0.12" z={0.25} drift={`${left ? -0.25 : 0.25},0`}>
              <p className="sw-d sw-yr">{m.year}</p>
            </El>
            <El p={`${left ? 0.2 : -0.2},0.04`} mobileP="0.08,0.165" z={-0.1} drift={`${left ? 0.2 : -0.2},0`}>
              <div className="sw-ms">
                <span className="sw-mono">{m.label}</span>
                {m.icon}
                <p>{m.text}</p>
                {m.link && (
                  <a href={m.link.href} target="_blank" rel="noreferrer">
                    {m.link.label}
                  </a>
                )}
              </div>
            </El>
          </Station>
        );
      })}

      {/* Tech stack: the tools flip onto a departures board */}
      <Station id="stack" label={t("menu.stack")} gap={3} hold={1.1} anchor="0.46,-0.21" mobileAnchor="0.46,-0.25">
        <El p="0,-0.36" mobileP="0,-0.42" z={0.35} drift="0,-0.1">
          <Split as="h2" text={t("stackTitle")} className="sw-d sw-svc-h" />
        </El>
        <El p="0,0.07" mobileP="0,0.08" drift="0,0.12">
          <DepartureBoard rows={stack} />
        </El>
      </Station>

      {/* Selected work */}
      <Station id="work" label={t("menu.work")} gap={3} hold={0.55} anchor="0.4,0.26" mobileAnchor="0.4,0.3">
        <El p="-0.12,-0.13" mobileP="-0.05,-0.064" z={0.3} drift="-0.15,0">
          <Split as="h2" text={t("workTitleTop")} className="sw-d sw-wk-h" />
        </El>
        <El p="0.14,0.11" mobileP="0.04,0.064" drift="0.15,0">
          <Split text={t("workTitleBottom")} className="sw-d sw-wk-h" />
        </El>
        <El p="-0.3,0.4" mobileP="0,0.3" z={-0.15}>
          <span className="sw-mono">{t("workNote")}</span>
        </El>
      </Station>

      {work.map((proj, i) => {
        const l = cardLayout[i % cardLayout.length];
        const side = l.x < 0 ? "l" : "r";
        return (
          <Station
            key={proj.name}
            label={t("menu.work")}
            gap={i ? 1.55 : 2.2}
            hold={0.38}
            ease={0.5}
            anchor={`${l.ax},${l.ay}`}
            mobileAnchor={`${side === "l" ? 0.43 : -0.43},0.36`}
          >
            <El p={`${l.x},${l.y}`} mobileP="0,-0.02" drift={`${side === "l" ? -0.25 : 0.25},0`} tilt={side === "l" ? 18 : -18}>
              <div style={{ "--w": l.w, "--ar": l.ar } as CSSProperties}>
                <ProjectCard index={i} total={work.length} project={proj} side={side} />
              </div>
            </El>
          </Station>
        );
      })}

      {/* Contact: a cargo plane drops the letters into place */}
      <Station id="contact" label={t("menu.contact")} gap={3.4} hold={1.2} anchor="0.44,-0.07" mobileAnchor="0.47,-0.07">
        <El p="0,-0.06">
          <div className="sw-drop">
            <Split as="h2" text={t("contactTitle")} className="sw-d" />
            <span className="sw-cargo" aria-hidden="true">
              <CargoPlane />
            </span>
          </div>
        </El>
        <El p="0,0.13" mobileP="0,0.1" z={-0.12} drift="0,0.1">
          <div className="sw-ct-row">
            <a className="sw-ct-mail" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
            <CopyEmail email={profile.email} label={t("copyEmail")} doneLabel={t("copied")} />
          </div>
        </El>
        <El p="0,0.3" mobileP="0,0.28" z={-0.2} drift="0,0.1">
          <div className="sw-ct-foot sw-mono">
            <a href={profile.github} target="_blank" rel="noreferrer">GitHub</a>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
            <a href={profile.instagram} target="_blank" rel="noreferrer">Instagram</a>
            <a href={profile.cv} target="_blank" rel="noreferrer">CV</a>
            <span>© 2026 Hanif Fauzi</span>
          </div>
        </El>
      </Station>

      <WorkOverlay projects={work} />
    </ScrollWorld>
  );
}

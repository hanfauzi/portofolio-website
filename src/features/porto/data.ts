// Portfolio content. Facts follow "Muhammad Hanif Fauzi CV - 2026 v5"; the wording is written for the site, not copied from the CV.
// The Indonesian card text lives in ./content/projects.id.ts.

import type { Locale } from "@/i18n/routing";
import { projectsIdCopy } from "./content/projects.id";

export type Project = {
  name: string;
  tagline: string;
  year: string;
  image?: string;
  /** Project logo shown on its own brand-colored panel when there is no screenshot. */
  logo?: { src: string; bg: string };
  summary: string;
  /** Slug of a long-form story at /projects/[slug], when the project has one. */
  story?: string;
  stack: string[];
  links: { label: string; href: string }[];
};

export const projects: Project[] = [
  {
    name: "HNF Office",
    tagline: "Virtual office for my AI agents",
    year: "2026",
    logo: { src: "/projects/hnf-office-mark.svg", bg: "#EAF4F2" },
    story: "hnf-office",
    summary:
      "An isometric office in the browser where my AI agents work in real time. Each agent is a character that walks to its desk, reacts to real events and answers chat, and every risky action still waits for my approval.",
    stack: ["React", "TypeScript", "Vite", "Python", "Server-Sent Events", "systemd"],
    links: [],
  },
  {
    name: "Arunika",
    tagline: "AI finance assistant on Telegram",
    year: "2026",
    logo: { src: "/projects/arunika-mark.svg", bg: "#14213D" },
    story: "arunika",
    summary:
      "A Telegram bot I use every day to log spending and budgets straight into Google Sheets. The AI can only draft entries; every write is signed and checked again by a separate worker before it touches the sheet.",
    stack: ["Python", "SQLite", "Telegram Bot API", "Google Sheets API", "MCP"],
    links: [],
  },
  {
    name: "CoffeBar",
    tagline: "Coffee shop management system",
    year: "2026",
    logo: { src: "/projects/coffebar-mark.svg", bg: "#F3E9DC" },
    story: "coffebar",
    summary:
      "A POS that costs stock first in, first out, so profit comes from the actual ingredient batches used. It also has a Gemini advisor that forecasts restocks for the next 30 days.",
    stack: ["React", "Vite", "NestJS", "Prisma", "PostgreSQL", "Gemini API"],
    links: [{ label: "GitHub", href: "https://github.com/hanfauzi/coffe-bar" }],
  },
  {
    name: "Laundry Web App",
    tagline: "Bootcamp final project",
    year: "2025",
    image: "/logo-laundr.jpg",
    summary:
      "Pickup and delivery laundry ordering with Midtrans payments and order tracking. I designed the PostgreSQL schema and the REST API behind it.",
    stack: ["Next.js", "Express.js", "PostgreSQL", "Prisma", "Midtrans"],
    links: [{ label: "Live site", href: "https://laundr-project.vercel.app/" }],
  },
  {
    name: "Tickly",
    tagline: "Event ticketing platform, bootcamp mini project",
    year: "2025",
    logo: { src: "/projects/tickly-mark.svg", bg: "#E6EDF8" },
    summary:
      "Event ticketing with separate organizer and participant roles, payments, email notifications and a sales dashboard for organizers.",
    stack: ["Next.js", "Express.js", "PostgreSQL", "Tailwind CSS"],
    links: [
      { label: "App code", href: "https://github.com/hanfauzi/mini-project-app" },
      { label: "API code", href: "https://github.com/hanfauzi/mini-project-api" },
    ],
  },
];

/** The cards in the visitor's language: the Indonesian copy replaces tagline, summary and link labels by project name. */
export const getProjects = (locale: Locale): Project[] =>
  locale === "id"
    ? projects.map((p) => {
        const id = projectsIdCopy[p.name];
        if (!id) return p;
        return {
          ...p,
          tagline: id.tagline,
          summary: id.summary,
          links: p.links.map((l) => ({ ...l, label: id.linkLabels?.[l.label] ?? l.label })),
        };
      })
    : projects;

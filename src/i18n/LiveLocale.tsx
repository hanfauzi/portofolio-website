"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { NextIntlClientProvider } from "next-intl";
import en from "../../messages/en.json";
import id from "../../messages/id.json";
import { routing, type Locale } from "./routing";

/*
  Language switching the way the UNICEF CMS does it with i18next: the choice lives in localStorage and the words change
  in place. The URL never changes, the page never reloads, the scroll position and the scene stay.

  Both message files ship to the browser (a few KB each). The server still renders "/" in English and "/id" in
  Indonesian, so old "/id" links keep working; landing on one also saves Indonesian as the visitor's choice.
*/

export const LOCALE_KEY = "hnf-locale";

const MESSAGES = { en, id };

const isLocale = (v: unknown): v is Locale => routing.locales.includes(v as Locale);

// Only the home page uses the site title; a case study's tab title is its own name and stays as it is.
const SITE_TITLES = Object.values(MESSAGES).map((m) => m.meta.title);

const SwitchContext = createContext<((next: Locale) => void) | null>(null);

/** Swaps the language in place. Null outside the provider. */
export const useSwitchLocale = () => useContext(SwitchContext);

export function LiveLocaleProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  // Quietly, for the saved choice on load: the words change before anyone is reading them.
  const apply = useCallback((next: Locale) => {
    setLocale(next);
    document.documentElement.lang = next;
    // The new words have new widths: once React has painted them, the scroll scene measures its letters again.
    requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new Event("sw:remeasure"))));
  }, []);

  // On a click: the browser snapshots the page, the words change underneath, and the two cross-fade (see
  // ::view-transition in globals.css). The snapshot is a picture, so the scroll scene's own animation is untouched,
  // and since the sky and the planes look the same in both, only the words appear to change.
  const animate = useCallback(
    (next: Locale) => {
      const swap = () => {
        flushSync(() => setLocale(next));
        document.documentElement.lang = next;
        // Measured inside the transition, so the new snapshot already has the titles at their new widths.
        window.dispatchEvent(new Event("sw:remeasure"));
      };
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(next);
      document.startViewTransition(swap);
    },
    [apply],
  );

  // First visit: keep what the server rendered. Later visits: use the saved choice. A "/id" link counts as a choice.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LOCALE_KEY);
      if (!isLocale(saved) && initialLocale !== routing.defaultLocale) localStorage.setItem(LOCALE_KEY, initialLocale);
    } catch {}
    if (isLocale(saved) && saved !== initialLocale) apply(saved);
  }, [initialLocale, apply]);

  // The tab title follows the language. Set after every render of a new locale, because Next writes the page's
  // metadata title when it hydrates, which can land after the saved choice was applied.
  useEffect(() => {
    const fix = () => {
      if (SITE_TITLES.includes(document.title)) document.title = MESSAGES[locale].meta.title;
    };
    fix();
    const t = setTimeout(fix, 500);
    return () => clearTimeout(t);
  }, [locale]);

  const switchLocale = useCallback(
    (next: Locale) => {
      try {
        localStorage.setItem(LOCALE_KEY, next);
      } catch {}
      animate(next);
    },
    [animate],
  );

  return (
    <SwitchContext.Provider value={switchLocale}>
      <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="Asia/Jakarta">
        {children}
      </NextIntlClientProvider>
    </SwitchContext.Provider>
  );
}

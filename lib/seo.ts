import type { Metadata } from "next";

/**
 * Canonical host. https://usechrps.com 308-redirects to https://www.usechrps.com,
 * so every canonical, og:url, sitemap and robots URL uses the www host.
 */
export const SITE_URL = "https://www.usechrps.com";
export const SITE_NAME = "Ch'rps";

export const DEFAULT_TITLE =
  "NFC Checklist App for Treat Shops, Drink Shops & Restaurants | Ch'rps";
export const DEFAULT_DESCRIPTION =
  "Ch'rps is an NFC checklist app that verifies opening, closing and cleaning checklists with a tap on a tag at the station. Built for treat shops, froyo, soda shops and restaurants. $49/month per location.";

export const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Ch'rps — Know the checklist got done. NFC checklist verification for treat shops, drink shops and restaurants.",
};

/** Absolute canonical URL for a path ("/" or "/pricing"). */
export function canonicalUrl(path: string): string {
  if (!path || path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Per-page metadata: canonical link, og:url for this page, and OG/Twitter
 * images. Next.js replaces (rather than deep-merges) openGraph/twitter when a
 * page defines them, so each page gets the full set here.
 */
export function pageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  /** Use the title as-is instead of applying the "%s — Ch'rps" template. */
  absoluteTitle?: boolean;
}): Metadata {
  const socialTitle = absoluteTitle
    ? title
    : title.includes(SITE_NAME)
      ? title
      : `${title} — ${SITE_NAME}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: canonicalUrl(path) },
    openGraph: {
      title: socialTitle,
      description,
      url: canonicalUrl(path),
      siteName: SITE_NAME,
      type: "website",
      locale: "en_US",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

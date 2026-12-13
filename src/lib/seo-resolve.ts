/**
 * Pure resolver: saved DB record → tokens → sitewide defaults → hardcoded
 * fallbacks. Also computes the health warnings shown in the admin editor.
 * Client-safe: shared by the storefront server function and the admin UI.
 */
import { registryEntry, type SeoRegistryEntry } from "./seo-registry";
import { getProductRatingSummary } from "@/data/reviews";

export interface SeoTokenContext {
  productName?: string | undefined;
  collectionName?: string | undefined;
  brand?: string | undefined;
  price?: number | undefined;
  inStock?: boolean | undefined;
  sku?: string | undefined;
  color?: string | undefined;
  categorySlug?: string | undefined;
}

export interface SeoSiteSettings {
  site_name: string;
  title_suffix: string;
  default_description: string;
  default_og_image_url: string;
  site_url: string;
  robots_preset: string;
}

export interface SeoRecord {
  page_path: string;
  page_type: string;
  meta_title: string | null;
  meta_description: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  canonical_url: string | null;
  robots_index: boolean;
  robots_follow: boolean;
  focus_keyword: string | null;
  json_ld: unknown;
  slug_override: string | null;
  sitemap_include: boolean;
  updated_at: string | null;
}

export interface SeoHeadData {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogType: string;
  ogImageUrl: string;
  canonicalUrl: string;
  index: boolean;
  follow: boolean;
  jsonLd: string | null;
  jsonLdScripts?: string[];
  /** field → which layer supplied it, for the admin "resolved view". */
  sources: Record<string, string>;
}

const BREADCRUMB_LABELS: Record<string, string> = {
  "/shop": "Shop All",
  "/new-arrivals": "New Arrivals",
  "/kurtis": "Kurtis",
  "/kurtas": "Kurtas",
  "/kurta-sets": "Kurta Sets",
  "/co-ord-sets": "Co-ord Sets",
  "/sale": "Sale",
  "/about": "About",
  "/blog": "Blog",
  "/contact": "Contact",
  "/size-guide": "Size Guide",
  "/shipping": "Shipping & Delivery",
  "/returns": "Returns & Exchange",
  "/faq": "FAQ",
  "/privacy": "Privacy Policy",
  "/terms": "Terms & Conditions",
};

function escapeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function expandTokens(text: string, tokens: SeoTokenContext): string {
  const brand = tokens.brand ?? "Desi Era";
  return text
    .replaceAll("{productName}", tokens.productName ?? "")
    .replaceAll("{collectionName}", tokens.collectionName ?? "")
    .replaceAll("{brand}", brand)
    .replaceAll("{price}", tokens.price != null ? String(tokens.price) : "");
}

function firstFromChain(
  values: (string | null | undefined)[],
): { value: string; source: 0 | 1 | 2 | 3 } | undefined {
  for (let i = 0 as 0 | 1 | 2 | 3; i < values.length; i = (i + 1) as 0 | 1 | 2 | 3) {
    const v = values[i];
    if (v != null && v.trim().length > 0) return { value: v.trim(), source: i };
  }
  return undefined;
}

const LAYER_NAMES = ["Saved setting", "Token template", "Sitewide default", "Hardcoded fallback"] as const;

export function resolveSeo(args: {
  path: string;
  record?: SeoRecord | null;
  site?: SeoSiteSettings | null;
  tokens?: SeoTokenContext;
}): SeoHeadData {
  const { path } = args;
  const record = args.record ?? null;
  const site = args.site ?? null;
  const tokens = args.tokens ?? {};
  const fallback: SeoRegistryEntry =
    registryEntry(path) ?? {
      path,
      type: "content",
      title: "Desi Era — Everyday Indian, Effortlessly Elevated",
      description: "Contemporary kurtis, kurtas, kurta sets and co-ord sets from Desi Era.",
    };

  const sources: Record<string, string> = {};

  // meta_title chain: saved record → (nothing; titles aren't token-templated by default) → registry fallback
  const titleChain = firstFromChain([record?.meta_title, fallback.title]);
  const titleSuffix = site?.title_suffix ?? " — Desi Era";
  let title = titleChain?.value ?? fallback.title;
  if (titleChain) sources["title"] = LAYER_NAMES[titleChain.source];
  // Only apply the suffix when the saved title doesn't already carry it.
  if (record?.meta_title && !title.includes("Desi Era")) title += titleSuffix;

  const descriptionChain = firstFromChain([
    record?.meta_description ? expandTokens(record.meta_description, tokens) : null,
    fallback.description,
  ]);
  const description = descriptionChain?.value ?? fallback.description;
  if (descriptionChain) sources["description"] = LAYER_NAMES[descriptionChain.source];

  const ogTitleChain = firstFromChain([
    record?.og_title ? expandTokens(record.og_title, tokens) : null,
    title,
  ]);
  const ogTitle = ogTitleChain?.value ?? title;
  if (ogTitleChain) sources["ogTitle"] = LAYER_NAMES[ogTitleChain.source];

  const ogDescriptionChain = firstFromChain([
    record?.og_description ? expandTokens(record.og_description, tokens) : null,
    description,
  ]);
  const ogDescription = ogDescriptionChain?.value ?? description;
  if (ogDescriptionChain) sources["ogDescription"] = LAYER_NAMES[ogDescriptionChain.source];

  const siteBase = (site?.site_url || "https://desiera.shop").replace(/\/+$/, "");

  const resolvedFallbackImage = fallback.imageUrl?.startsWith("https://")
    ? fallback.imageUrl
    : fallback.imageUrl?.startsWith("/assets/")
      ? `${siteBase}${fallback.imageUrl}`
      : null;

  const ogImageChain = firstFromChain([
    record?.og_image_url,
    resolvedFallbackImage,
    site?.default_og_image_url,
    "https://desiera.shop/og-desi-era.jpg",
  ]);
  const ogImageUrl = ogImageChain?.value ?? "https://desiera.shop/og-desi-era.jpg";
  if (ogImageChain) sources["ogImageUrl"] = LAYER_NAMES[ogImageChain.source];

  const canonicalPath = record?.slug_override ? `/product/${record.slug_override}` : path;
  const canonicalChain = firstFromChain([
    record?.canonical_url,
    site?.site_url ? `${site.site_url}${canonicalPath}` : `https://desiera.shop${canonicalPath}`,
  ]);
  const canonicalUrl = canonicalChain?.value ?? `https://desiera.shop${canonicalPath}`;
  if (canonicalChain) sources["canonicalUrl"] = LAYER_NAMES[canonicalChain.source];

  const index = record ? record.robots_index : fallback.type !== "utility";
  const follow = record ? record.robots_follow : true;

  const productSlug = path.startsWith("/product/") ? path.slice("/product/".length) : "";
  const ratingSummary =
    fallback.type === "product" && productSlug ? getProductRatingSummary(productSlug) : null;

  const defaultProductJsonLd =
    !record?.json_ld && fallback.type === "product" && tokens.productName && tokens.price != null
      ? escapeJsonLd({
          "@context": "https://schema.org",
          "@type": "Product",
          name: tokens.productName,
          description,
          image: ogImageUrl,
          ...(tokens.sku ? { sku: tokens.sku } : {}),
          ...(tokens.color ? { color: tokens.color } : {}),
          ...(tokens.collectionName ? { category: tokens.collectionName } : {}),
          brand: { "@type": "Brand", name: "Desi Era" },
          offers: {
            "@type": "Offer",
            url: canonicalUrl,
            priceCurrency: "INR",
            price: tokens.price,
            itemCondition: "https://schema.org/NewCondition",
            availability:
              tokens.inStock === false
                ? "https://schema.org/OutOfStock"
                : "https://schema.org/InStock",
          },
          ...(ratingSummary && ratingSummary.count > 0
            ? {
                aggregateRating: {
                  "@type": "AggregateRating",
                  ratingValue: ratingSummary.average,
                  reviewCount: ratingSummary.count,
                  bestRating: 5,
                  worstRating: 1,
                },
                review: ratingSummary.reviews.map((r) => ({
                  "@type": "Review",
                  author: { "@type": "Person", name: r.author },
                  datePublished: r.date,
                  name: r.title,
                  reviewBody: r.body,
                  reviewRating: {
                    "@type": "Rating",
                    ratingValue: r.rating,
                    bestRating: 5,
                    worstRating: 1,
                  },
                })),
              }
            : {}),
        })
      : null;

  const homeOrgJsonLd =
    !record?.json_ld && fallback.type === "home"
      ? escapeJsonLd({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Desi Era",
          url: siteBase,
          logo: `${siteBase}/favicon.png`,
          sameAs: ["https://www.instagram.com/desiera.shop/"],
          email: "priyajain121106@gmail.com",
          telephone: "+91-7062623864",
          contactPoint: {
            "@type": "ContactPoint",
            telephone: "+91-7062623864",
            email: "priyajain121106@gmail.com",
            contactType: "customer service",
            areaServed: "IN",
          },
        })
      : null;

  const homeWebsiteJsonLd =
    !record?.json_ld && fallback.type === "home"
      ? escapeJsonLd({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Desi Era",
          url: siteBase,
          potentialAction: {
            "@type": "SearchAction",
            target: `${siteBase}/search?q={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        })
      : null;

  let breadcrumbJsonLd: string | null = null;
  if (fallback.type === "product" && tokens.productName) {
    const items = [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteBase}/` },
      ...(tokens.collectionName && tokens.categorySlug
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: tokens.collectionName,
              item: `${siteBase}/${tokens.categorySlug}`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: tokens.productName,
              item: canonicalUrl,
            },
          ]
        : [
            {
              "@type": "ListItem",
              position: 2,
              name: tokens.productName,
              item: canonicalUrl,
            },
          ]),
    ];
    breadcrumbJsonLd = escapeJsonLd({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items,
    });
  } else if (path !== "/" && fallback.type !== "utility") {
    const pageLabel = BREADCRUMB_LABELS[path] ?? title.split(/[|–—]/)[0]?.trim() ?? path;
    breadcrumbJsonLd = escapeJsonLd({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${siteBase}/` },
        { "@type": "ListItem", position: 2, name: pageLabel, item: canonicalUrl },
      ],
    });
  }

  const primaryJsonLd = record?.json_ld
    ? escapeJsonLd(record.json_ld)
    : (defaultProductJsonLd ?? homeOrgJsonLd);

  const jsonLdScripts = [
    ...(primaryJsonLd ? [primaryJsonLd] : []),
    ...(homeWebsiteJsonLd ? [homeWebsiteJsonLd] : []),
    ...(breadcrumbJsonLd ? [breadcrumbJsonLd] : []),
  ];

  const jsonLd = primaryJsonLd;
  if (jsonLd) sources["jsonLd"] = record?.json_ld ? LAYER_NAMES[0] : LAYER_NAMES[3];

  return {
    title,
    description,
    ogTitle,
    ogDescription,
    ogType: fallback.type === "product" ? "product" : "website",
    ogImageUrl,
    canonicalUrl,
    index,
    follow,
    jsonLd,
    jsonLdScripts,
    sources,
  };
}

export interface SeoWarning {
  level: "error" | "warning" | "info";
  message: string;
}

export function analyzeSeo(input: {
  title: string;
  description: string;
  ogImageUrl: string;
  canonicalUrl: string;
  focusKeyword?: string | null;
  index: boolean;
  follow: boolean;
  sitemapInclude: boolean;
  jsonLd?: string | null;
}): SeoWarning[] {
  const warnings: SeoWarning[] = [];
  const { title, description } = input;

  if (title.trim().length < 15) {
    warnings.push({ level: "error", message: "Title is too short to rank (aim 30–60 characters)." });
  } else if (title.trim().length > 60) {
    warnings.push({ level: "warning", message: `Title is ${title.trim().length} characters — it will be truncated in Google (aim ≤60).` });
  }

  if (description.trim().length < 70) {
    warnings.push({ level: "warning", message: `Description is ${description.trim().length} characters — aim 70–160.` });
  } else if (description.trim().length > 160) {
    warnings.push({ level: "warning", message: `Description is ${description.trim().length} characters — it will be truncated (aim ≤160).` });
  }

  if (input.focusKeyword) {
    const kw = input.focusKeyword.trim().toLowerCase();
    if (kw && !title.toLowerCase().includes(kw) && !description.toLowerCase().includes(kw)) {
      warnings.push({ level: "warning", message: `Focus keyword "${input.focusKeyword.trim()}" appears in neither the title nor the description.` });
    }
  }

  if (!/^https:\/\//.test(input.ogImageUrl)) {
    warnings.push({ level: "error", message: "Social image must be an absolute https:// URL." });
  }
  if (!/^https:\/\//.test(input.canonicalUrl)) {
    warnings.push({ level: "error", message: "Canonical URL must be an absolute https:// URL." });
  }
  if (/desiera\.lovable\.app/.test(input.canonicalUrl)) {
    warnings.push({ level: "error", message: "Canonical points at the preview domain instead of desiera.shop." });
  }

  if (input.index === false && input.sitemapInclude) {
    warnings.push({ level: "error", message: "Page is set to noindex but still marked for the sitemap — turn off the sitemap flag." });
  }
  if (input.index === false) {
    warnings.push({ level: "info", message: "Page is noindex: Google will not show it in results." });
  }

  if (input.jsonLd) {
    try {
      const parsed = JSON.parse(input.jsonLd) as unknown;
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        warnings.push({ level: "error", message: "JSON-LD must be a single JSON object." });
      } else if (!("@context" in parsed) || !String((parsed as Record<string, unknown>)["@context"]).includes("schema.org")) {
        warnings.push({ level: "warning", message: 'JSON-LD is missing "@context": "https://schema.org".' });
      }
    } catch {
      warnings.push({ level: "error", message: "JSON-LD is not valid JSON." });
    }
  }

  return warnings;
}

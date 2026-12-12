/**
 * Shared Blog SEO helpers for generating fallback metadata from post title,
 * primary keyword, excerpt, and article HTML without truncating admin-saved values.
 */

const ENTITY_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&quot;": '"',
  "&#39;": "'",
  "&lt;": "<",
  "&gt;": ">",
};

export function stripHtmlForSeo(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(nbsp|amp|quot|#39|lt|gt);/gi, (m) => ENTITY_MAP[m.toLowerCase()] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

function trimAtWordBoundary(text: string, maxLength: number): string {
  const clean = text.trim();
  if (clean.length <= maxLength) return clean;
  const slice = clean.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(maxLength * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,:;.\-–—\s]+$/, "")}…`;
}

export function autoBlogMetaTitle(input: {
  metaTitle?: string | null;
  title: string;
  focusKeyword?: string | null;
}): string {
  const explicit = input.metaTitle?.trim();
  if (explicit) return explicit;

  const baseTitle = input.title.trim() || "Desi Era Blog";
  const kw = input.focusKeyword?.trim();
  const hasKw = kw ? baseTitle.toLowerCase().includes(kw.toLowerCase()) : true;

  let candidate = baseTitle;
  if (kw && !hasKw && baseTitle.length + kw.length + 3 <= 50) {
    candidate = `${baseTitle} — ${kw}`;
  }
  return candidate.length + " | Desi Era".length <= 65
    ? `${candidate} | Desi Era`
    : candidate;
}

export function autoBlogMetaDescription(input: {
  metaDescription?: string | null;
  excerpt?: string | null;
  contentHtml?: string | null;
  focusKeyword?: string | null;
  title?: string | null;
}): string {
  const explicit = input.metaDescription?.trim();
  if (explicit) return explicit;

  const excerpt = input.excerpt?.trim() ?? "";
  const body = input.contentHtml ? stripHtmlForSeo(input.contentHtml) : "";
  const fallbackTitle = input.title?.trim() ?? "";
  const kw = input.focusKeyword?.trim() ?? "";

  let raw = excerpt || body || fallbackTitle;
  if (!raw) return "";

  if (kw && !raw.toLowerCase().includes(kw.toLowerCase())) {
    const withKeyword = `${kw} — ${raw}`;
    if (withKeyword.length <= 160 || !excerpt) {
      raw = withKeyword;
    }
  }

  return trimAtWordBoundary(raw, 158);
}


/**
 * Client-side blog reads through the browser Supabase client.
 *
 * Used as a fallback on the statically hosted site (desiera.shop), where
 * server-function RPCs are unavailable: the browser queries the database
 * directly under the anon read policies. Public pages first try the server
 * function (SSR/prerender) and fall back to these helpers.
 */
import { supabase } from "@/integrations/supabase/client";
import type { BlogListingFilters, BlogListingPost, BlogListingResult, BlogPostResult } from "./blog.functions";

const LIST_COLUMNS =
  "id, slug, title, excerpt, featured_image_url, featured_image_alt, author_name, published_at, reading_time_minutes, tags, category_id, blog_categories(name, slug)";

const ALLOWED_TAGS = new Set([
  "h1", "h2", "h3", "p", "br", "hr", "ul", "ol", "li", "strong", "b",
  "em", "i", "s", "blockquote", "a", "img", "table", "thead", "tbody",
  "tr", "th", "td",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "target", "rel"]),
  img: new Set(["src", "alt", "title"]),
  th: new Set(["colspan", "rowspan"]),
  td: new Set(["colspan", "rowspan"]),
};

/** Browser-safe allowlist sanitizer matching the server's sanitizeBlogHtml policy. */
function sanitizeBlogHtmlClient(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html.replace(/<[^>]*>/g, "");
  }
  const doc = new DOMParser().parseFromString(html, "text/html");

  function cleanNode(node: Node): void {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        const tag = el.tagName.toLowerCase();
        if (!ALLOWED_TAGS.has(tag)) {
          if (tag === "script" || tag === "style") {
            el.remove();
          } else {
            cleanNode(el);
            const frag = doc.createDocumentFragment();
            while (el.firstChild) frag.appendChild(el.firstChild);
            el.replaceWith(frag);
          }
          continue;
        }
        const allowed = ALLOWED_ATTRS[tag];
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (!allowed?.has(name)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if ((name === "href" || name === "src") && !/^https:\/\//i.test(attr.value.trim())) {
            el.removeAttribute(attr.name);
          }
        }
        if (tag === "a" && el.hasAttribute("href")) {
          el.setAttribute("rel", "noopener noreferrer");
        }
        cleanNode(el);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  }

  cleanNode(doc.body);
  return doc.body.innerHTML;
}

export interface BlogCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
}

/** Categories are fully public; read them straight from the browser client. */
export async function fetchBlogCategories(): Promise<BlogCategory[]> {
  const { data, error } = await supabase
    .from("blog_categories")
    .select("id, name, slug, description, sort_order")
    .order("sort_order")
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as BlogCategory[];
}

export async function fetchBlogListing(filters: BlogListingFilters): Promise<BlogListingResult> {
  const limit = Math.min(Math.max(filters.limit ?? 9, 1), 24);
  const offset = Math.max(filters.offset ?? 0, 0);
  const selectColumns = filters.category
    ? LIST_COLUMNS.replace("blog_categories(name, slug)", "blog_categories!inner(name, slug)")
    : LIST_COLUMNS;

  let query = supabase
    .from("blog_posts")
    .select(selectColumns, { count: "exact" })
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .range(offset, offset + limit - 1);

  if (filters.category) query = query.eq("blog_categories.slug", filters.category);
  if (filters.q) {
    const term = filters.q.replace(/[,()]/g, " ").trim().slice(0, 60);
    if (term) query = query.or(`title.ilike.%${term}%,excerpt.ilike.%${term}%`);
  }

  const { data, error, count } = await query;
  if (error) throw new Error(error.message);
  return { posts: (data ?? []) as unknown as BlogListingPost[], total: count ?? 0 };
}

export async function fetchBlogPost(slug: string): Promise<BlogPostResult> {
  const { data: post, error } = await supabase
    .from("blog_posts")
    .select("*, blog_categories(name, slug)")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!post) return { post: null, related: [] };

  const typed = post as NonNullable<BlogPostResult["post"]>;
  let related: BlogListingPost[] = [];
  if (typed.category_id) {
    const { data: relatedRows } = await supabase
      .from("blog_posts")
      .select(LIST_COLUMNS)
      .eq("status", "published")
      .eq("category_id", typed.category_id)
      .neq("slug", slug)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(3);
    related = (relatedRows ?? []) as BlogListingPost[];
  }
  return { post: { ...typed, content: sanitizeBlogHtmlClient(typed.content) }, related };
}

/**
 * Server functions behind the blog admin panel and public blog pages.
 * - Public reads use the publishable client (anon SELECT policies).
 * - Writes require a signed-in user with the `admin` role (re-verified here).
 */
import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import sanitizeHtml from "sanitize-html";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type PublicClient = ReturnType<typeof createClient<Database>>;
type Supabase = SupabaseClient<Database>;

function getPublicSupabase(): PublicClient {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Public database access is not configured");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      // Opaque sb_ keys aren't JWTs; send apikey, not an Authorization bearer.
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

async function requireAdmin(context: { supabase: Supabase; userId: string }) {
  const { data: isAdmin, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!isAdmin) throw new Error("Forbidden: admin role required");
}

const LIST_COLUMNS =
  "id, slug, title, excerpt, featured_image_url, featured_image_alt, author_name, published_at, reading_time_minutes, tags, category_id, blog_categories(name, slug)";

const BLOG_ALLOWED_TAGS = [
  "h1", "h2", "h3", "p", "br", "hr", "ul", "ol", "li", "strong", "b",
  "em", "i", "s", "blockquote", "a", "img", "table", "thead", "tbody",
  "tr", "th", "td",
];

function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: BLOG_ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    allowedSchemes: ["https"],
    allowedSchemesByTag: { img: ["https"] },
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }, true),
    },
  });
}

function cleanTextList(value: unknown, limit: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, limit);
}

function sanitizeSearchTerm(term: string): string {
  // PostgREST .or() syntax breaks on commas and parentheses in user input.
  return term.replace(/[,()]/g, " ").trim().slice(0, 60);
}

/* ------------------------------ Public reads ------------------------------ */

export interface BlogListingFilters {
  category?: string | undefined;
  q?: string | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

export type BlogListingPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  featured_image_url: string | null;
  featured_image_alt: string | null;
  author_name: string;
  published_at: string | null;
  reading_time_minutes: number;
  tags: string[];
  category_id: string | null;
  blog_categories: { name: string | null; slug: string | null } | null;
};

export interface BlogListingResult {
  posts: BlogListingPost[];
  total: number;
}

function validateListingFilters(input: unknown = {}): BlogListingFilters {
  const values = typeof input === "object" && input !== null
    ? input as Record<string, unknown>
    : {};
  return {
    category: typeof values["category"] === "string" ? values["category"].trim().slice(0, 120) : undefined,
    q: typeof values["q"] === "string" ? values["q"].trim().slice(0, 120) : undefined,
    limit: typeof values["limit"] === "number" ? values["limit"] : undefined,
    offset: typeof values["offset"] === "number" ? values["offset"] : undefined,
  };
}

/** Public: published posts with optional category/search filters and paging. */
export const getBlogListing = createServerFn({ method: "GET" })
  .inputValidator(validateListingFilters)
  .handler(async ({ data }): Promise<BlogListingResult> => {
    const supabase = getPublicSupabase();
    const limit = Math.min(Math.max(Number.isInteger(data.limit) ? data.limit ?? 9 : 9, 1), 24);
    const offset = Math.max(Number.isInteger(data.offset) ? data.offset ?? 0 : 0, 0);

    const selectColumns = data.category
      ? LIST_COLUMNS.replace("blog_categories(name, slug)", "blog_categories!inner(name, slug)")
      : LIST_COLUMNS;

    let query = supabase
      .from("blog_posts")
      .select(selectColumns, { count: "exact" })
      .eq("status", "published")
      .order("published_at", { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1);

    if (data.category) query = query.eq("blog_categories.slug", data.category);
    if (data.q) {
      const term = sanitizeSearchTerm(data.q);
      if (term) query = query.or(`title.ilike.%${term}%,excerpt.ilike.%${term}%`);
    }

    const { data: posts, error, count } = await query;
    if (error) throw new Error(error.message);
    return { posts: (posts ?? []) as unknown as BlogListingPost[], total: count ?? 0 };
  });

export interface BlogPostResult {
  post: (Database["public"]["Tables"]["blog_posts"]["Row"] & {
    blog_categories: { name: string | null; slug: string | null } | null;
  }) | null;
  related: BlogListingPost[];
}

/** Public: one published post by slug plus up to 3 related posts. */
export const getBlogPost = createServerFn({ method: "GET" })
  .inputValidator((input: { slug?: unknown }) => ({
    slug: typeof input?.slug === "string" ? input.slug.trim().slice(0, 120) : "",
  }))
  .handler(async ({ data }): Promise<BlogPostResult> => {
    if (!data.slug) return { post: null, related: [] };
    const supabase = getPublicSupabase();
    const { data: post, error } = await supabase
      .from("blog_posts")
      .select("*, blog_categories(name, slug)")
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!post) return { post: null, related: [] };

    const typed = post as NonNullable<BlogPostResult["post"]>;
    let related: BlogListingPost[] = [];
    if (typed?.category_id) {
      const { data: relatedRows } = await supabase
        .from("blog_posts")
        .select(LIST_COLUMNS)
        .eq("status", "published")
        .eq("category_id", typed.category_id)
        .neq("slug", data.slug)
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(3);
      related = (relatedRows ?? []) as BlogListingPost[];
    }
    return { post: { ...typed, content: sanitizeBlogHtml(typed.content) }, related };
  });

/* ------------------------------ Admin reads ------------------------------- */

export interface BlogDashboardData {
  counts: { all: number; published: number; drafts: number };
  recent: {
    id: string;
    slug: string;
    title: string;
    status: Database["public"]["Enums"]["blog_status"];
    updated_at: string;
    published_at: string | null;
    category_name: string | null;
  }[];
}

/** Admin: dashboard counts and recently updated posts. */
export const getBlogDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BlogDashboardData> => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    await requireAdmin(auth);
    const supabase = auth.supabase;

    const { count: all, error: allError } = await supabase.from("blog_posts").select("id", { count: "exact", head: true });
    if (allError) throw new Error(allError.message);
    const { count: published, error: publishedError } = await supabase
      .from("blog_posts")
      .select("id", { count: "exact", head: true })
      .eq("status", "published");
    if (publishedError) throw new Error(publishedError.message);
    const { data: recent, error: recentError } = await supabase
      .from("blog_posts")
      .select("id, slug, title, status, updated_at, published_at, blog_categories(name)")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (recentError) throw new Error(recentError.message);

    return {
      counts: { all: all ?? 0, published: published ?? 0, drafts: (all ?? 0) - (published ?? 0) },
      recent: (recent ?? []).map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        status: r.status,
        updated_at: r.updated_at,
        published_at: r.published_at,
        category_name: r.blog_categories?.name ?? null,
      })),
    };
  });

/** Admin: one post (any status) by slug for the editor. */
export const getAdminBlogPost = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { slug?: unknown }) => ({
    slug: typeof input?.slug === "string" ? input.slug.trim().slice(0, 120) : "",
  }))
  .handler(async ({ data, context }) => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    await requireAdmin(auth);
    if (!data.slug) return { post: null };
    const supabase = auth.supabase;
    const { data: post, error } = await supabase
      .from("blog_posts")
      .select("*, blog_categories(name, slug)")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { post: post ? { ...post, content: sanitizeBlogHtml(post.content) } : null };
  });

/* ------------------------------ Admin writes ------------------------------ */

function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!cleaned) throw new Error("Slug cannot be empty");
  if (cleaned.length > 120) throw new Error("Slug is too long");
  return cleaned;
}

function sanitizeUrl(value: string | null | undefined, label: string): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (!/^https:\/\//.test(trimmed)) throw new Error(`${label} must be an absolute https:// URL`);
  return trimmed;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
}

export interface BlogPostInput {
  id?: string | undefined;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  featured_image_url: string | null;
  featured_image_alt: string | null;
  category_id: string | null;
  tags: string[];
  author_name: string;
  published_at: string | null;
  status: "draft" | "published";
  meta_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
  secondary_keywords: string[];
  canonical_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  robots_index: boolean;
}

/** Admin: create or update one post. Publishing sets the publication date. */
export const saveBlogPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: BlogPostInput) => input)
  .handler(async ({ data, context }) => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    await requireAdmin(auth);
    const supabase = auth.supabase;

    const title = typeof data.title === "string" ? data.title.trim().slice(0, 160) : "";
    if (!title) throw new Error("Title is required");
    const slug = sanitizeSlug(data.slug);
    const excerpt = typeof data.excerpt === "string" ? data.excerpt.trim().slice(0, 600) || null : null;
    const rawContent = typeof data.content === "string" ? data.content : "";
    if (rawContent.length > 250_000) throw new Error("Post content is too large");
    const content = sanitizeBlogHtml(rawContent);
    const status = data.status === "published" ? "published" : "draft";
    const publishedAt = typeof data.published_at === "string" ? data.published_at.trim() : "";
    if (publishedAt && Number.isNaN(Date.parse(publishedAt))) throw new Error("Publication date is invalid");

    const words = stripHtml(content).split(/\s+/).filter(Boolean).length;
    const reading_time_minutes = Math.max(1, Math.round(words / 200) || 1);

    const insert: Database["public"]["Tables"]["blog_posts"]["Insert"] = {
      slug,
      title,
      excerpt,
      content,
      featured_image_url: sanitizeUrl(data.featured_image_url, "Featured image URL"),
      featured_image_alt: data.featured_image_alt?.trim() || null,
      category_id: data.category_id || null,
      tags: cleanTextList(data.tags, 12, 60),
      author_name: typeof data.author_name === "string" ? data.author_name.trim().slice(0, 100) || "Desi Era" : "Desi Era",
      published_at: publishedAt || (status === "published" ? new Date().toISOString() : null),
      reading_time_minutes,
      status,
      meta_title: typeof data.meta_title === "string" ? data.meta_title.trim().slice(0, 160) || null : null,
      meta_description: typeof data.meta_description === "string" ? data.meta_description.trim().slice(0, 320) || null : null,
      focus_keyword: typeof data.focus_keyword === "string" ? data.focus_keyword.trim().slice(0, 120) || null : null,
      secondary_keywords: cleanTextList(data.secondary_keywords, 10, 120),
      canonical_url: sanitizeUrl(data.canonical_url, "Canonical URL"),
      og_title: data.og_title?.trim() || null,
      og_description: data.og_description?.trim() || null,
      og_image_url: sanitizeUrl(data.og_image_url, "Social image"),
      robots_index: data.robots_index,
    };

    const { error } = data.id
      ? await supabase.from("blog_posts").update(insert).eq("id", data.id).select("id").single()
      : await supabase.from("blog_posts").insert(insert).select("id").single();
    if (error) {
      if (error.code === "23505") throw new Error("Another post already uses this URL slug");
      throw new Error(error.message);
    }
    return { ok: true, slug };
  });

/** Admin: publish or unpublish one post. */
export const setBlogPostStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: "draft" | "published" }) => input)
  .handler(async ({ data, context }) => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    await requireAdmin(auth);
    const supabase = auth.supabase;
    if (data.status !== "draft" && data.status !== "published") throw new Error("Invalid post status");
    const patch: Database["public"]["Tables"]["blog_posts"]["Update"] = { status: data.status };
    if (data.status === "published") {
      // Keep the original date when re-publishing; stamp only the first publish.
      const { data: row } = await supabase
        .from("blog_posts")
        .select("published_at")
        .eq("id", data.id)
        .single();
      patch["published_at"] = row?.published_at ?? new Date().toISOString();
    }
    const { error } = await supabase.from("blog_posts").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: delete one post permanently. */
export const deleteBlogPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    await requireAdmin(auth);
    const supabase = auth.supabase;
    const { error } = await supabase.from("blog_posts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------------- Categories ------------------------------- */

export interface BlogCategoryInput {
  id?: string;
  name: string;
  slug?: string;
  description?: string | null;
  sort_order?: number;
}

/** Admin: create or update a blog category. */
export const saveBlogCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: BlogCategoryInput) => input)
  .handler(async ({ data, context }) => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    await requireAdmin(auth);
    const supabase = auth.supabase;
    const name = typeof data.name === "string" ? data.name.trim().slice(0, 100) : "";
    if (!name) throw new Error("Category name is required");
    const insert: Database["public"]["Tables"]["blog_categories"]["Insert"] = {
      name,
      slug: data.slug ? sanitizeSlug(data.slug) : sanitizeSlug(name),
      description: typeof data.description === "string" ? data.description.trim().slice(0, 500) || null : null,
      sort_order: Number.isInteger(data.sort_order) ? data.sort_order ?? 0 : 0,
    };
    const { error } = data.id
      ? await supabase.from("blog_categories").update(insert).eq("id", data.id).select("id").single()
      : await supabase.from("blog_categories").insert(insert).select("id").single();
    if (error) {
      if (error.code === "23505") throw new Error("A category with this URL slug already exists");
      throw new Error(error.message);
    }
    return { ok: true };
  });

/** Admin: delete a category. Posts keep existing but lose the category. */
export const deleteBlogCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    await requireAdmin(auth);
    const supabase = auth.supabase;
    const { error } = await supabase.from("blog_categories").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Protected UI check; every admin data function still performs its own role check. */
export const isCurrentUserAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ admin: boolean; userId: string }> => {
    const auth = context as unknown as { supabase: Supabase; userId: string };
    const { data: isAdmin, error } = await auth.supabase.rpc("has_role", {
      _user_id: auth.userId,
      _role: "admin",
    });
    if (error) throw new Error(error.message);
    return { admin: isAdmin === true, userId: auth.userId };
  });

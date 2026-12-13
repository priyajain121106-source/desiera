import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getBlogPost, type BlogPostResult } from "@/lib/blog.functions";
import { fetchBlogPost } from "@/lib/blog-client";
import { autoBlogMetaDescription, autoBlogMetaTitle } from "@/lib/blog-seo";

export const Route = createFileRoute("/blog_/$slug")({
  loader: async ({ params }) => {
    let result: BlogPostResult | null = null;
    try {
      result = await getBlogPost({ data: { slug: params.slug } });
    } catch {
      if (typeof window !== "undefined") {
        try {
          result = await fetchBlogPost(params.slug);
        } catch {
          return { post: null, related: [], unavailable: true };
        }
      } else {
        return { post: null, related: [], unavailable: true };
      }
    }
    if (!result.post) {
      // notFound() must escape the try/catch above — throw it out here.
      throw notFound();
    }
    return { ...result, unavailable: false };
  },
  head: ({ loaderData }) => {
    const post = loaderData?.post;
    if (!post) {
      return {
        meta: [
          { title: "Blog — Desi Era" },
          { name: "robots", content: "noindex, nofollow" },
        ],
      };
    }
    const title = autoBlogMetaTitle({
      metaTitle: post.meta_title,
      title: post.title,
      focusKeyword: post.focus_keyword,
    });
    const description = autoBlogMetaDescription({
      metaDescription: post.meta_description,
      excerpt: post.excerpt,
      contentHtml: post.content,
      focusKeyword: post.focus_keyword,
      title: post.title,
    });
    const candidateImage = post.og_image_url?.trim() || post.featured_image_url?.trim();
    const image = candidateImage?.startsWith("https://")
      ? candidateImage
      : "https://desiera.shop/og-desi-era.jpg";
    const canonical = post.canonical_url?.trim() || `https://desiera.shop/blog/${post.slug}`;
    const ogTitle = post.og_title?.trim() || title;
    const ogDescription = post.og_description?.trim() || description;
    const keywords = [post.focus_keyword?.trim(), ...post.tags, ...post.secondary_keywords]
      .filter((k): k is string => Boolean(k))
      .join(", ");

    const blogPostingJsonLd: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: ogTitle,
      description,
      image: [image],
      datePublished: post.published_at ?? post.created_at,
      dateModified: post.updated_at,
      author: { "@type": "Organization", name: post.author_name || "Desi Era" },
      publisher: {
        "@type": "Organization",
        name: "Desi Era",
        url: "https://desiera.shop",
        logo: {
          "@type": "ImageObject",
          url: "https://desiera.shop/favicon.png",
        },
      },
      mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
      ...(keywords ? { keywords } : {}),
      ...(post.blog_categories?.name ? { articleSection: post.blog_categories.name } : {}),
    };

    const breadcrumbItems = [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://desiera.shop/" },
      { "@type": "ListItem", position: 2, name: "Blog", item: "https://desiera.shop/blog" },
      ...(post.blog_categories?.name && post.blog_categories.slug
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: post.blog_categories.name,
              item: `https://desiera.shop/blog?category=${encodeURIComponent(post.blog_categories.slug)}`,
            },
            { "@type": "ListItem", position: 4, name: post.title, item: canonical },
          ]
        : [{ "@type": "ListItem", position: 3, name: post.title, item: canonical }]),
    ];

    const breadcrumbJsonLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems,
    };

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: ogTitle },
        { property: "og:description", content: ogDescription },
        { property: "og:type", content: "article" },
        { property: "og:url", content: canonical },
        { property: "og:image", content: image },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: ogTitle },
        { name: "twitter:description", content: ogDescription },
        { name: "twitter:image", content: image },
        {
          name: "robots",
          content: post.robots_index ? "index, follow" : "noindex, nofollow",
        },
      ],
      links: [{ rel: "canonical", href: canonical }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(blogPostingJsonLd).replace(/</g, "\\u003c"),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  component: BlogPostPage,
  notFoundComponent: MissingPost,
  errorComponent: MissingPost,
});

function MissingPost() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 font-display text-3xl">This story has moved on</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        The post you're looking for doesn't exist or is no longer published.
      </p>
      <Link to="/blog" className="mt-6 inline-flex items-center justify-center bg-primary px-6 py-3 text-xs uppercase tracking-[0.14em] text-primary-foreground">
        Back to the journal
      </Link>
    </div>
  );
}

function BlogPostPage() {
  const data = Route.useLoaderData() as
    | (BlogPostResult & { unavailable: boolean })
    | undefined;

  // Fallback for statically prerendered/hydrated states when loader didn't resolve server RPC.
  const { slug } = Route.useParams();
  const fallback = useQuery({
    queryKey: ["blog-post-fallback", slug],
    queryFn: () => fetchBlogPost(slug),
    enabled: !!data?.unavailable,
  });

  const post = data?.post ?? fallback.data?.post ?? null;
  const related = data?.related ?? fallback.data?.related ?? [];

  if (!post) {
    if (data?.unavailable && fallback.isLoading) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-24">
          <div className="aspect-[16/9] animate-pulse rounded-lg bg-muted/40" />
        </div>
      );
    }
    return <MissingPost />;
  }

  const date = post.published_at
    ? new Date(post.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <article className="mx-auto max-w-3xl px-4 py-14">
      <nav className="text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link to="/blog" className="hover:text-accent">
          Blog
        </Link>
        {post.blog_categories?.name ? (
          <>
            <span className="mx-2">/</span>
            <Link
              to="/blog"
              search={post.blog_categories.slug ? { category: post.blog_categories.slug } : {}}
              className="hover:text-accent"
            >
              {post.blog_categories.name}
            </Link>
          </>
        ) : null}
      </nav>

      {post.blog_categories?.name ? <p className="eyebrow mt-6">{post.blog_categories.name}</p> : null}
      <h1 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">{post.title}</h1>
      <p className="mt-3 text-xs uppercase tracking-[0.12em] text-muted-foreground">
        {post.author_name}
        {date ? ` · ${date}` : ""} · {post.reading_time_minutes} min read
      </p>

      {post.featured_image_url ? (
        <img
          src={post.featured_image_url}
          alt={post.featured_image_alt ?? post.title}
          width={1344}
          height={756}
          fetchPriority="high"
          decoding="async"
          className="mt-8 h-auto w-full rounded-lg object-cover"
        />
      ) : null}

      {post.excerpt ? (
        <p className="mt-8 border-l-2 border-accent pl-4 font-display text-lg text-muted-foreground">
          {post.excerpt}
        </p>
      ) : null}

      <div
        className="blog-content mt-8"
        dangerouslySetInnerHTML={{ __html: post.content }}
      />

      {post.tags.length > 0 ? (
        <div className="mt-10 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <span key={tag} className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      {related.length > 0 ? (
        <section className="mt-14 border-t pt-10">
          <h2 className="font-display text-2xl">Keep reading</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {related.map((rel) => (
              <Link
                key={rel.id}
                to="/blog/$slug"
                params={{ slug: rel.slug }}
                className="group block overflow-hidden rounded-lg border transition-shadow hover:shadow-md"
              >
                {rel.featured_image_url ? (
                  <img
                    src={rel.featured_image_url}
                    alt={rel.featured_image_alt ?? rel.title}
                    width={800}
                    height={600}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : null}
                <div className="p-4">
                  <p className="font-display text-base leading-snug">{rel.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{rel.reading_time_minutes} min read</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-14 rounded-lg border bg-muted/20 px-6 py-10 text-center">
        <p className="eyebrow">Ready to wear it?</p>
        <h2 className="mt-2 font-display text-3xl">Everyday Indian, Effortlessly Elevated</h2>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center justify-center bg-primary px-8 py-3 text-xs uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90"
        >
          Explore the collection
        </Link>
        <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <Link to="/kurtis" className="underline-offset-4 hover:text-foreground hover:underline">
            Women's Kurtis
          </Link>
          <Link to="/kurtas" className="underline-offset-4 hover:text-foreground hover:underline">
            Women's Kurtas
          </Link>
          <Link to="/kurta-sets" className="underline-offset-4 hover:text-foreground hover:underline">
            Kurta Sets
          </Link>
          <Link to="/co-ord-sets" className="underline-offset-4 hover:text-foreground hover:underline">
            Co-ord Sets
          </Link>
          <Link to="/new-arrivals" className="underline-offset-4 hover:text-foreground hover:underline">
            New Arrivals
          </Link>
        </div>
      </section>
    </article>
  );
}

import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getBlogDashboard } from "@/lib/blog.functions";
import { seoRegistry } from "@/lib/seo-registry";
import {
  analyzeSeo,
  resolveSeo,
  type SeoRecord,
  type SeoSiteSettings,
} from "@/lib/seo-resolve";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HealthBadge } from "./admin";

export const Route = createFileRoute("/_authenticated/admin/seo")({
  head: () => ({
    meta: [
      { title: "SEO Dashboard — Desi Era Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: SeoDashboard,
});

const TYPE_LABEL: Record<string, string> = {
  home: "Home",
  collection: "Collection",
  product: "Product",
  content: "Content",
  utility: "Utility",
};

interface DashboardRow {
  path: string;
  type: string;
  title: string;
  titleLength: number;
  descriptionLength: number;
  canonical: string;
  index: boolean;
  sitemap: boolean;
  updated: string | null;
  health: "error" | "warning" | "ok";
  warnings: number;
  hasOverride: boolean;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function SeoDashboard() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [nonIndexOnly, setNonIndexOnly] = useState(false);
  const [customizedOnly, setCustomizedOnly] = useState(false);
  const [sitemapOpen, setSitemapOpen] = useState(false);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["seo-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("seo_settings").select("*");
      return (data ?? []) as SeoRecord[];
    },
  });

  const { data: site } = useQuery({
    queryKey: ["seo-site-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("seo_site_settings").select("*").eq("id", 1).maybeSingle();
      return (data ?? null) as SeoSiteSettings | null;
    },
  });

  const { data: blogDashboard } = useQuery({
    queryKey: ["blog-dashboard"],
    queryFn: () => getBlogDashboard(),
  });

  const { data: publishedBlogSlugs } = useQuery({
    queryKey: ["seo-published-blog-slugs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("blog_posts")
        .select("slug, robots_index, updated_at")
        .eq("status", "published")
        .order("published_at", { ascending: false });
      return data ?? [];
    },
  });

  const dashboardRows = useMemo<DashboardRow[]>(() => {
    const byPath = new Map((rows ?? []).map((r) => [r.page_path, r]));
    return seoRegistry.map((entry) => {
      const record = byPath.get(entry.path) ?? null;
      const resolved = resolveSeo({
        path: entry.path,
        record,
        site: site ?? null,
        tokens: {
          productName: entry.productName,
          collectionName: entry.collectionName,
          price: entry.price,
        },
      });
      const sitemapInclude = record ? record.sitemap_include : entry.type !== "utility";
      const warnings = analyzeSeo({
        title: resolved.title,
        description: resolved.description,
        ogImageUrl: resolved.ogImageUrl,
        canonicalUrl: resolved.canonicalUrl,
        focusKeyword: record?.focus_keyword ?? null,
        index: resolved.index,
        follow: resolved.follow,
        sitemapInclude,
        jsonLd: resolved.jsonLd,
      });
      const health: DashboardRow["health"] = warnings.some((w) => w.level === "error")
        ? "error"
        : warnings.some((w) => w.level === "warning")
          ? "warning"
          : "ok";
      return {
        path: entry.path,
        type: entry.type,
        title: resolved.title,
        titleLength: resolved.title.length,
        descriptionLength: resolved.description.length,
        canonical: resolved.canonicalUrl,
        index: resolved.index,
        sitemap: sitemapInclude,
        updated: record?.updated_at ?? null,
        health,
        warnings: warnings.filter((w) => w.level !== "info").length,
        hasOverride: !!record,
      };
    });
  }, [rows, site]);

  const filtered = dashboardRows.filter((row) => {
    const q = search.trim().toLowerCase();
    if (q && !row.path.toLowerCase().includes(q) && !row.title.toLowerCase().includes(q)) return false;
    if (typeFilter !== "all" && row.type !== typeFilter) return false;
    if (issuesOnly && row.health === "ok") return false;
    if (nonIndexOnly && row.index) return false;
    if (customizedOnly && !row.hasOverride) return false;
    return true;
  });

  const counts = useMemo(() => {
    const errors = dashboardRows.filter((r) => r.health === "error").length;
    const warns = dashboardRows.filter((r) => r.health === "warning").length;
    const good = dashboardRows.filter((r) => r.health === "ok").length;
    const customized = dashboardRows.filter((r) => r.hasOverride).length;
    return { errors, warns, good, customized, total: dashboardRows.length };
  }, [dashboardRows]);

  const sitemapXml = useMemo(() => {
    const siteBase = (site?.site_url || "https://desiera.shop").replace(/\/+$/, "");
    const urls: string[] = [];

    for (const row of dashboardRows) {
      if (!row.sitemap || !row.index) continue;
      const loc = escapeXml(row.canonical || `${siteBase}${row.path}`);
      const priority = row.path === "/" ? "<priority>1.0</priority>" : "";
      urls.push(`  <url><loc>${loc}</loc>${priority}</url>`);
    }

    for (const post of publishedBlogSlugs ?? []) {
      if (!post.robots_index) continue;
      const loc = escapeXml(`${siteBase}/blog/${post.slug}`);
      const lastmod = post.updated_at ? `<lastmod>${post.updated_at.slice(0, 10)}</lastmod>` : "";
      urls.push(`  <url><loc>${loc}</loc>${lastmod}</url>`);
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  }, [dashboardRows, publishedBlogSlugs, site?.site_url]);

  async function copySitemap() {
    await navigator.clipboard.writeText(sitemapXml);
    toast.success("sitemap.xml copied to clipboard");
  }

  function downloadSitemap() {
    const blob = new Blob([sitemapXml], { type: "application/xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sitemap.xml";
    link.click();
    URL.revokeObjectURL(url);
  }

  const blogCounts = blogDashboard?.counts ?? { all: 0, published: 0, drafts: 0 };

  return (
    <div className="space-y-8">
      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Tracked pages" value={counts.total} />
        <StatCard label="Healthy" value={counts.good} tone="good" />
        <StatCard label="To review" value={counts.warns} tone="warn" />
        <StatCard label="Needs attention" value={counts.errors} tone="error" />
        <div className="flex flex-col justify-between rounded-lg border bg-muted/20 px-4 py-3">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Blog Panel</p>
            <p className="mt-1 font-display text-xl">
              {blogCounts.published} published · {blogCounts.drafts} drafts
            </p>
          </div>
          <div className="mt-2 flex gap-3 text-xs">
            <Link to="/admin/blog" className="text-accent underline underline-offset-4">
              Manage blog
            </Link>
            <Link
              to="/admin/blog/edit"
              search={{ slug: undefined }}
              className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              New post
            </Link>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {counts.customized} of {counts.total} pages have saved SEO overrides. Unsaved pages use built-in storefront defaults.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setSitemapOpen(true)}>
            Generate sitemap.xml
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/seo/redirects">Redirects</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/admin/seo/settings">Sitewide defaults</Link>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by path or title…"
          className="w-64"
          aria-label="Search pages"
        />
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-44" aria-label="Filter by page type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {Object.entries(TYPE_LABEL).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={issuesOnly}
            onChange={(e) => setIssuesOnly(e.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          Only pages with warnings
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={nonIndexOnly}
            onChange={(e) => setNonIndexOnly(e.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          Only noindex pages
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={customizedOnly}
            onChange={(e) => setCustomizedOnly(e.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          Only customized
        </label>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Page</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Title (len)</TableHead>
              <TableHead>Desc (len)</TableHead>
              <TableHead>Index</TableHead>
              <TableHead>Sitemap</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead>Health</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  Loading pages…
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  No pages match these filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.path}>
                  <TableCell className="font-medium">
                    <span className="block">{row.path}</span>
                    {row.hasOverride ? (
                      <span className="text-[11px] text-accent">saved setting</span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">fallback copy</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs">{TYPE_LABEL[row.type] ?? row.type}</TableCell>
                  <TableCell className="text-xs">
                    {row.titleLength} chars
                    <span className="block max-w-52 truncate text-muted-foreground">{row.title}</span>
                  </TableCell>
                  <TableCell className="text-xs">{row.descriptionLength} chars</TableCell>
                  <TableCell className="text-xs">{row.index ? "index" : "noindex"}</TableCell>
                  <TableCell className="text-xs">{row.sitemap ? "in sitemap" : "excluded"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {row.updated ? new Date(row.updated).toLocaleDateString() : "—"}
                  </TableCell>
                  <TableCell>
                    <HealthBadge level={row.health} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      to="/admin/seo/edit"
                      search={{ path: row.path }}
                      className="text-xs uppercase tracking-[0.12em] text-accent underline underline-offset-4"
                    >
                      Edit SEO
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Sitemap XML Dialog */}
      <Dialog open={sitemapOpen} onOpenChange={setSitemapOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Generated sitemap.xml</DialogTitle>
            <DialogDescription>
              Includes all indexable storefront pages marked for the sitemap plus{" "}
              {(publishedBlogSlugs ?? []).filter((p) => p.robots_index).length} published blog post(s).
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-96 overflow-auto rounded-md border bg-muted/30 p-3 font-mono text-xs leading-relaxed">
            {sitemapXml}
          </pre>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={copySitemap}>
              Copy XML
            </Button>
            <Button onClick={downloadSitemap}>Download sitemap.xml</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "good" | "warn" | "error";
}) {
  return (
    <div className="rounded-lg border px-4 py-3">
      <p
        className={
          tone === "error"
            ? "font-display text-2xl text-destructive"
            : tone === "good"
              ? "font-display text-2xl text-primary"
              : tone === "warn"
                ? "font-display text-2xl text-accent"
                : "font-display text-2xl"
        }
      >
        {value}
      </p>
      <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    </div>
  );
}


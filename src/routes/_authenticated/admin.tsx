import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { isCurrentUserAdmin } from "@/lib/blog.functions";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/Logo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "SEO & Blog Admin — Desi Era" },
      { name: "description", content: "Manage Desi Era SEO metadata, redirects, and journal posts." },
      { property: "og:title", content: "SEO & Blog Admin — Desi Era" },
      { property: "og:description", content: "Manage Desi Era SEO metadata, redirects, and journal posts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin/seo" as const, label: "SEO dashboard", exact: true },
  { to: "/admin/seo/settings" as const, label: "Sitewide defaults", exact: true },
  { to: "/admin/seo/redirects" as const, label: "Redirects", exact: true },
  { to: "/admin/blog" as const, label: "Blog", exact: false },
];

function AdminLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const checkAdmin = useServerFn(isCurrentUserAdmin);
  const { data, isLoading } = useQuery({
    queryKey: ["is-admin"],
    queryFn: () => checkAdmin(),
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-24 text-center text-sm text-muted-foreground">
        Checking access…
      </div>
    );
  }

  if (!data?.admin) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-3xl">Not authorized</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This Google account ({data?.userId.slice(0, 8)}…) does not have permission
          to manage SEO settings or the journal. Ask the store owner to enable
          admin access for your account.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" onClick={signOut}>
            Sign out
          </Button>
          <Button asChild>
            <Link to="/">Back to shop</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div className="flex items-center gap-4">
          <Logo size="sm" />
          <div>
            <p className="eyebrow">SEO &amp; Content</p>
            <h1 className="font-display text-2xl">Admin Panel</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <nav className="flex flex-wrap gap-1" aria-label="Admin">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact }}
                className="rounded-full px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-primary data-[status=active]:text-primary-foreground"
                activeProps={{ "data-status": "active" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Button variant="outline" size="sm" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </div>
      <div className="mt-8">
        <Outlet />
      </div>
    </div>
  );
}

export function HealthBadge({ level }: { level: "error" | "warning" | "ok" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide",
        level === "error" && "bg-destructive/10 text-destructive",
        level === "warning" && "bg-accent/20 text-foreground",
        level === "ok" && "bg-primary/10 text-primary",
      )}
    >
      {level === "error" ? "Needs attention" : level === "warning" ? "Review" : "Good"}
    </span>
  );
}

import { useEffect, useState } from "react";
import {
  createFileRoute,
  Link,
  notFound,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { getSeoForPath, resolveRedirect } from "@/lib/seo-data.functions";
import { fetchRedirectTarget } from "@/lib/seo-client";
import { seoHead, type SeoHeadData } from "@/lib/seo-route";
import { resolveSeo } from "@/lib/seo-resolve";
import {
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  Star,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { ProductCard } from "@/components/site/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  categoryBySlug,
  formatINR,
  productBySlug,
  products,
} from "@/data/products";
import { getProductRatingSummary, type ProductReview } from "@/data/reviews";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/product/$slug")({
  loader: async ({ params }) => {
    const product = productBySlug(params.slug);
    if (!product) {
      // Honor admin-managed slug redirects before declaring the piece gone.
      let to: string | null = null;
      try {
        to = (await resolveRedirect({ data: { from: `/product/${params.slug}` } })).to;
      } catch {
        to =
          typeof window !== "undefined"
            ? await fetchRedirectTarget(`/product/${params.slug}`)
            : null;
      }
      if (to && to.startsWith("/") && !to.startsWith("//")) throw redirect({ href: to });
      throw notFound();
    }
    let seo: SeoHeadData;
    try {
      seo = await getSeoForPath({
        data: {
          path: `/product/${params.slug}`,
          productName: product.name,
          collectionName: categoryBySlug(product.category)?.name ?? product.category,
          price: product.price,
          inStock: product.inStock,
          sku: product.id,
          color: product.colorName,
          categorySlug: product.category,
        },
      });
    } catch {
      // Static prerender fallback: hardcoded metadata for this product.
      seo = resolveSeo({
        path: `/product/${params.slug}`,
        record: null,
        site: null,
        tokens: {
          productName: product.name,
          collectionName: categoryBySlug(product.category)?.name ?? product.category,
          price: product.price,
          inStock: product.inStock,
          sku: product.id,
          color: product.colorName,
          categorySlug: product.category,
        },
      });
    }
    return { product, seo };
  },
  head: ({ loaderData }) => {
    const p = loaderData?.product;
    if (!p || !loaderData.seo) {
      return {
        meta: [
          { title: "Product unavailable — Desi Era" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    return seoHead(loaderData.seo);
  },
  component: ProductPage,
  errorComponent: () => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl">This product didn't load</h1>
      <Link to="/shop" className="mt-6 inline-block text-sm text-accent underline">
        Back to shop
      </Link>
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-4xl">Piece not found</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        This style may have sold out or moved.
      </p>
      <Link to="/shop" className="mt-6 inline-block text-sm text-accent underline">
        Browse all products
      </Link>
    </div>
  ),
});

function ProductPage() {
  const { product } = Route.useLoaderData();
  const { addToCart, setCartOpen, toggleWishlist, isWishlisted } = useStore();
  const navigate = useNavigate();

  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [pincode, setPincode] = useState("");
  const [pinChecked, setPinChecked] = useState(false);
  const [customReviews, setCustomReviews] = useState<ProductReview[]>([]);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revName, setRevName] = useState("");
  const [revCity, setRevCity] = useState("");
  const [revSize, setRevSize] = useState(product.sizes[1] ?? product.sizes[0] ?? "M");
  const [revRating, setRevRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [revTitle, setRevTitle] = useState("");
  const [revBody, setRevBody] = useState("");

  useEffect(() => {
    setSize(null);
    setQty(1);
    setActiveImage(0);
    setPinChecked(false);
    setReviewFormOpen(false);
    setRevSize(product.sizes[1] ?? product.sizes[0] ?? "M");
    try {
      const saved = localStorage.getItem(`desiera_reviews_${product.slug}`);
      setCustomReviews(saved ? (JSON.parse(saved) as ProductReview[]) : []);
    } catch {
      setCustomReviews([]);
    }
  }, [product.id, product.slug, product.sizes]);

  const baseSummary = getProductRatingSummary(product.slug);
  const allReviews = [...customReviews, ...baseSummary.reviews];
  const reviewCount = allReviews.length;
  const averageRating =
    reviewCount > 0
      ? Math.round((allReviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount) * 10) / 10
      : 0;

  const category = categoryBySlug(product.category);
  const wished = isWishlisted(product.id);
  const discount = product.compareAtPrice
    ? Math.round(
        ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100,
      )
    : 0;

  const related = [
    ...products.filter((p) => p.category === product.category && p.id !== product.id),
    ...products.filter((p) => p.category !== product.category),
  ].slice(0, 4);

  const requireSize = () => {
    if (!size) {
      toast.error("Please select a size first");
      return false;
    }
    return true;
  };

  const handleAdd = () => {
    if (!product.inStock) return;
    if (!requireSize()) return;
    addToCart(product.id, size!, qty);
    toast.success(`${product.name} (${size}) added to bag`);
    setCartOpen(true);
  };

  const handleBuyNow = () => {
    if (!product.inStock) return;
    if (!requireSize()) return;
    addToCart(product.id, size!, qty);
    navigate({ to: "/checkout" });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
      <Breadcrumbs
        items={[
          { label: category?.name ?? "Shop", to: `/${product.category}` },
          { label: product.name },
        ]}
      />

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        {/* Gallery */}
        <div className="flex flex-col-reverse items-start gap-4 self-start md:flex-row">
          <div className={cn("flex gap-3 md:flex-col", product.images.length < 2 && "hidden")}>
            {product.images.map((img, i) => (
              <button
                key={img + i}
                type="button"
                onClick={() => setActiveImage(i)}
                aria-label={`View image ${i + 1}`}
                aria-current={activeImage === i}
                className={cn(
                  "w-16 shrink-0 border transition-colors md:w-20",
                  activeImage === i ? "border-foreground" : "border-transparent",
                )}
              >
                <img
                  src={img}
                  alt=""
                  width={160}
                  height={213}
                  className="aspect-3/4 w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </button>
            ))}
          </div>
          <div className="flex-1 bg-secondary">
            <img
              src={product.images[activeImage]}
              alt={`${product.name} — ${product.colorName}`}
              width={900}
              height={1200}
              fetchPriority="high"
              decoding="async"
              className="aspect-3/4 w-full object-cover"
            />
          </div>
        </div>

        {/* Details */}
        <div className="lg:pt-4">
          <p className="eyebrow">{category?.name}</p>
          <h1 className="mt-3 text-3xl md:text-4xl">{product.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{product.colorName}</p>

          <a
            href="#customer-reviews"
            className="mt-4 inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="flex items-center gap-0.5" aria-label={`Rated ${averageRating} out of 5`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={cn(
                    "size-3.5",
                    i < Math.round(averageRating)
                      ? "fill-accent text-accent"
                      : "text-muted-foreground/50",
                  )}
                  strokeWidth={1.3}
                />
              ))}
            </span>
            <span className="text-xs text-foreground">{averageRating.toFixed(1)}</span>
            <span className="text-xs underline underline-offset-4">
              ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
            </span>
          </a>

          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <span className="text-2xl">{formatINR(product.price)}</span>
            {product.compareAtPrice ? (
              <>
                <span className="text-sm text-muted-foreground line-through">
                  {formatINR(product.compareAtPrice)}
                </span>
                <span className="bg-sale px-2 py-1 text-[0.625rem] uppercase tracking-[0.18em] text-primary-foreground">
                  {discount}% Off
                </span>
              </>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Inclusive of all taxes
          </p>

          <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
            {product.description}
          </p>

          {/* Size */}
          <div className="mt-8">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Select size</p>
              <Link
                to="/size-guide"
                className="flex items-center gap-1.5 text-xs text-accent underline underline-offset-4"
              >
                <Ruler className="size-3.5" /> Size guide
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!product.inStock}
                  aria-pressed={size === s}
                  onClick={() => setSize(s)}
                  className={cn(
                    "min-w-12 border px-3 py-2.5 text-xs tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                    size === s
                      ? "border-foreground bg-foreground text-primary-foreground"
                      : "border-border hover:border-foreground",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity */}
          <div className="mt-8">
            <p className="eyebrow">Quantity</p>
            <div className="mt-3 inline-flex items-center border border-border">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 py-2.5 transition-colors hover:text-accent"
              >
                <Minus className="size-3.5" />
              </button>
              <span className="min-w-10 text-center text-sm" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(10, q + 1))}
                className="px-3 py-2.5 transition-colors hover:text-accent"
              >
                <Plus className="size-3.5" />
              </button>
            </div>
          </div>

          {/* CTAs */}
          <div className="mt-8 flex flex-col gap-3">
            <div className="flex gap-3">
              <Button
                size="lg"
                className="h-12 flex-1"
                onClick={handleAdd}
                disabled={!product.inStock}
              >
                {product.inStock ? "Add to Bag" : "Sold Out"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-pressed={wished}
                aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                className="size-12"
                onClick={() => {
                  toggleWishlist(product.id);
                  toast.success(wished ? "Removed from wishlist" : "Saved to wishlist");
                }}
              >
                <Heart className={cn("size-4", wished && "fill-accent text-accent")} />
              </Button>
            </div>
            <Button
              variant="outline"
              size="lg"
              className="h-12"
              onClick={handleBuyNow}
              disabled={!product.inStock}
            >
              Buy Now
            </Button>
          </div>

          <div className="mt-8 border border-border p-5">
            <p className="eyebrow">Check delivery</p>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setPinChecked(true);
              }}
            >
              <Input
                value={pincode}
                onChange={(e) =>
                  setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                placeholder="Enter 6-digit pincode"
                aria-label="Delivery pincode"
                className="h-11"
              />
              <Button
                type="submit"
                variant="secondary"
                className="h-11 shrink-0"
                disabled={pincode.length !== 6}
              >
                Check
              </Button>
            </form>
            {pinChecked ? (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Usually delivered to {pincode} in 3–6 business days. Cash on
                Delivery available on eligible pincodes.
              </p>
            ) : null}
            <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <Truck className="size-3.5" aria-hidden="true" /> Free shipping across
                India
              </li>
              <li className="flex items-center gap-2">
                <RotateCcw className="size-3.5" aria-hidden="true" /> Easy returns &
                exchange — see{" "}
                <Link to="/returns" className="underline underline-offset-2">
                  policy
                </Link>
              </li>
              <li>Cash on Delivery available on eligible pincodes</li>
            </ul>
          </div>

          {/* Info accordions */}
          <Accordion type="single" collapsible className="mt-8" defaultValue="details">
            <AccordionItem value="details">
              <AccordionTrigger className="text-xs uppercase tracking-[0.16em]">
                Product details
              </AccordionTrigger>
              <AccordionContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {product.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="fabric">
              <AccordionTrigger className="text-xs uppercase tracking-[0.16em]">
                Fabric & care
              </AccordionTrigger>
              <AccordionContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {product.fabricAndCare.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="styling">
              <AccordionTrigger className="text-xs uppercase tracking-[0.16em]">
                Styling suggestions
              </AccordionTrigger>
              <AccordionContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {product.stylingNote}
                </p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="shipping">
              <AccordionTrigger className="text-xs uppercase tracking-[0.16em]">
                Shipping & returns
              </AccordionTrigger>
              <AccordionContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Orders are dispatched from our studio. Full timelines and the
                  returns window are on the{" "}
                  <Link to="/shipping" className="underline underline-offset-2">
                    Shipping
                  </Link>{" "}
                  and{" "}
                  <Link to="/returns" className="underline underline-offset-2">
                    Returns
                  </Link>{" "}
                  pages.
                </p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      {/* Customer reviews */}
      <section id="customer-reviews" className="mt-20 border-t border-border pt-14">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">Customer reviews</p>
            <h2 className="mt-2 text-2xl md:text-3xl">How it wears in real life</h2>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex items-center gap-0.5" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      "size-4",
                      i < Math.round(averageRating)
                        ? "fill-accent text-accent"
                        : "text-muted-foreground/40",
                    )}
                    strokeWidth={1.3}
                  />
                ))}
              </div>
              <p className="text-sm text-foreground">
                <strong>{averageRating.toFixed(1)}</strong> out of 5 · Based on {reviewCount} verified{" "}
                {reviewCount === 1 ? "review" : "reviews"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setReviewFormOpen((v) => !v)}
            className="self-start md:self-auto"
          >
            {reviewFormOpen ? "Cancel" : "Write a review"}
          </Button>
        </div>

        {reviewFormOpen ? (
          <form
            className="mt-8 grid gap-4 border border-border bg-secondary/50 p-6 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!revName.trim() || !revTitle.trim() || !revBody.trim()) return;
              const entry: ProductReview = {
                id: `rev-user-${Date.now()}`,
                author: revName.trim(),
                city: revCity.trim() || "India",
                rating: revRating,
                title: revTitle.trim(),
                body: revBody.trim(),
                sizePurchased: revSize,
                date: new Date().toISOString().slice(0, 10),
                verified: false,
              };
              const next = [entry, ...customReviews];
              setCustomReviews(next);
              try {
                localStorage.setItem(`desiera_reviews_${product.slug}`, JSON.stringify(next));
              } catch {
                // ignore storage quota errors
              }
              setRevName("");
              setRevCity("");
              setRevTitle("");
              setRevBody("");
              setReviewFormOpen(false);
              toast.success("Thank you for your review");
            }}
          >
            <div>
              <Label htmlFor="rev-name" className="text-xs uppercase tracking-[0.14em]">
                Your name
              </Label>
              <Input
                id="rev-name"
                required
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="e.g. Ananya R."
                className="mt-2 h-10 bg-background"
              />
            </div>
            <div>
              <Label htmlFor="rev-city" className="text-xs uppercase tracking-[0.14em]">
                City (optional)
              </Label>
              <Input
                id="rev-city"
                value={revCity}
                onChange={(e) => setRevCity(e.target.value)}
                placeholder="e.g. Jaipur"
                className="mt-2 h-10 bg-background"
              />
            </div>
            <div>
              <Label htmlFor="rev-size" className="text-xs uppercase tracking-[0.14em]">
                Size purchased
              </Label>
              <select
                id="rev-size"
                value={revSize}
                onChange={(e) => setRevSize(e.target.value)}
                className="mt-2 h-10 w-full border border-input bg-background px-3 text-sm"
              >
                {product.sizes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="text-xs uppercase tracking-[0.14em] font-medium">Rating</span>
              <div className="mt-2 flex h-10 items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} stars`}
                    onClick={() => setRevRating(n as 1 | 2 | 3 | 4 | 5)}
                    className="p-1"
                  >
                    <Star
                      className={cn(
                        "size-5 transition-colors",
                        n <= revRating ? "fill-accent text-accent" : "text-muted-foreground/40",
                      )}
                      strokeWidth={1.3}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="rev-title" className="text-xs uppercase tracking-[0.14em]">
                Review headline
              </Label>
              <Input
                id="rev-title"
                required
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="How was the fit and fabric?"
                className="mt-2 h-10 bg-background"
              />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="rev-body" className="text-xs uppercase tracking-[0.14em]">
                Your review
              </Label>
              <Textarea
                id="rev-body"
                required
                rows={3}
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
                placeholder="Share how it fits, feels, and pairs…"
                className="mt-2 bg-background"
              />
            </div>
            <div className="md:col-span-2">
              <Button type="submit">Submit review</Button>
            </div>
          </form>
        ) : null}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {allReviews.map((review) => (
            <article key={review.id} className="flex flex-col justify-between border border-border p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-0.5"
                    aria-label={`Rated ${review.rating} out of 5`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          "size-3.5",
                          i < review.rating ? "fill-accent text-accent" : "text-muted-foreground/40",
                        )}
                        strokeWidth={1.3}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(review.date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg text-foreground">{review.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{review.body}</p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{review.author}</span>
                <span>{review.city}</span>
                <span>· Size {review.sizePurchased}</span>
                {review.verified ? (
                  <span className="inline-flex items-center gap-1 text-primary">
                    <CheckCircle2 className="size-3" aria-hidden="true" /> Verified Buyer
                  </span>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      {related.length ? (
        <section className="mt-24">
          <h2 className="text-2xl md:text-3xl">You may also like</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

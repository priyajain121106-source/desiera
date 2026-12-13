/**
 * The single source of truth for every shareable page on the site.
 * These hardcoded values are the fallback used when a page has no saved
 * metadata row yet (or when the backend is briefly unreachable).
 */
import { products } from "@/data/products";

export type SeoPageType = "home" | "collection" | "product" | "content" | "utility";

export interface SeoRegistryEntry {
  path: string;
  type: SeoPageType;
  title: string;
  description: string;
  /** Extra context available as tokens ({productName} etc.) in saved overrides. */
  productName?: string | undefined;
  collectionName?: string | undefined;
  price?: number | undefined;
  imageUrl?: string | undefined;
}

const CATEGORY_LABEL: Record<string, string> = {
  kurtis: "Kurtis",
  kurtas: "Kurtas",
  "kurta-sets": "Kurta Sets",
  "co-ord-sets": "Co-ord Sets",
};

const STATIC_ENTRIES: SeoRegistryEntry[] = [
  {
    path: "/",
    type: "home",
    title: "Women's Kurtis, Kurta Sets & Co-ord Sets | Desi Era",
    description:
      "Shop stylish women's kurtis, kurta sets and co-ord sets at Desi Era. Discover everyday ethnic wear that blends Indian tradition with effortless style.",
  },
  {
    path: "/shop",
    type: "collection",
    title: "Shop Women's Ethnic Wear Online | Desi Era",
    description:
      "Explore the Desi Era collection of women's kurtis, kurta sets and co-ord sets. Find versatile styles for everyday wear and special moments.",
  },
  {
    path: "/new-arrivals",
    type: "collection",
    title: "New Arrivals – Women's Kurtis & Sets | Desi Era",
    description:
      "Be the first to explore new arrivals at Desi Era. Discover the latest women's kurtis, kurta sets and co-ord sets for a fresh wardrobe update.",
  },
  {
    path: "/kurtis",
    type: "collection",
    title: "Women's Kurtis Online – Everyday & Stylish | Desi Era",
    description:
      "Discover women's kurtis at Desi Era, from easy everyday styles to elegant looks. Shop versatile designs that make dressing simple and stylish.",
  },
  {
    path: "/kurtas",
    type: "collection",
    title: "Women's Kurtas Online – Everyday & Festive | Desi Era",
    description:
      "Shop women's Kurtas at Desi Era for everyday wear. Free shipping across India, Cash on Delivery available.",
  },
  {
    path: "/kurta-sets",
    type: "collection",
    title: "Women's Kurta Sets Online | Shop Desi Era",
    description:
      "Explore women's kurta sets at Desi Era. Find coordinated ethnic outfits designed for comfortable everyday wear, workdays and special occasions.",
  },
  {
    path: "/co-ord-sets",
    type: "collection",
    title: "Women's Co-ord Sets Online | Shop Desi Era",
    description:
      "Shop women's co-ord sets at Desi Era. Explore easy-to-style matching outfits that bring a polished, modern touch to your everyday wardrobe.",
  },
  {
    path: "/sale",
    type: "collection",
    title: "Women's Ethnic Wear Sale – Kurtis & Sets | Desi Era",
    description: "Reduced kurtis, kurtas and sets from Desi Era. Limited pieces, limited sizes.",
  },
  {
    path: "/about",
    type: "content",
    title: "About Desi Era – Everyday Indian, Effortlessly Elevated",
    description:
      "Meet Desi Era, a women's ethnic wear brand celebrating everyday Indian style through thoughtfully chosen kurtis, kurta sets and co-ord sets.",
  },
  {
    path: "/blog",
    type: "content",
    title: "Women's Ethnic Wear & Styling Tips | Desi Era Blog",
    description:
      "Explore Desi Era's blog for kurti styling ideas, ethnic fashion trends, outfit inspiration and practical tips to elevate your everyday Indian wardrobe.",
  },
  {
    path: "/contact",
    type: "content",
    title: "Contact Desi Era – We're Here to Help",
    description:
      "Need help with an order, product or query? Get in touch with Desi Era. We're happy to assist you with your shopping experience.",
  },
  {
    path: "/size-guide",
    type: "content",
    title: "Size Guide — Desi Era",
    description:
      "Body measurements and fit guidance for Desi Era kurtis, kurtas, kurta sets and co-ord sets.",
  },
  {
    path: "/shipping",
    type: "content",
    title: "Shipping & Delivery — Desi Era",
    description:
      "Shipping timelines, Cash on Delivery availability and order tracking for Desi Era orders across India.",
  },
  {
    path: "/returns",
    type: "content",
    title: "Returns & Exchange — Desi Era",
    description: "How to request a return or size exchange on Desi Era kurtis, kurtas and sets.",
  },
  {
    path: "/faq",
    type: "content",
    title: "FAQs – Orders, Payments & Shopping | Desi Era",
    description:
      "Find answers to common questions about shopping at Desi Era, including orders, payments, shipping, returns, refunds and exchanges.",
  },
  {
    path: "/privacy",
    type: "content",
    title: "Privacy Policy — Desi Era",
    description:
      "Read the Desi Era Privacy Policy to learn how we collect, use, share, and protect your personal data and order information.",
  },
  {
    path: "/terms",
    type: "content",
    title: "Terms & Conditions — Desi Era",
    description:
      "The terms that govern your use of the Desi Era website and any order you place with us.",
  },
  // Utility pages: kept out of the sitemap and not worth optimizing.
  {
    path: "/search",
    type: "utility",
    title: "Search — Desi Era",
    description: "Search the Desi Era collection of kurtis, kurtas, kurta sets and co-ord sets.",
  },
  {
    path: "/cart",
    type: "utility",
    title: "Shopping Bag — Desi Era",
    description:
      "Review the kurtis, kurtas and sets in your Desi Era shopping bag before checkout.",
  },
  {
    path: "/checkout",
    type: "utility",
    title: "Checkout — Desi Era",
    description:
      "Complete your Desi Era order with free shipping across India and Cash on Delivery on eligible pincodes.",
  },
  {
    path: "/account",
    type: "utility",
    title: "Account — Desi Era",
    description:
      "Sign in to your Desi Era account to track orders and manage addresses.",
  },
  {
    path: "/wishlist",
    type: "utility",
    title: "Wishlist — Desi Era",
    description:
      "View your saved Desi Era kurtis, kurtas, kurta sets, and co-ord sets in one place and add your size to bag anytime.",
  },
];

const PRODUCT_ENTRIES: SeoRegistryEntry[] = products.map((p) => ({
  path: `/product/${p.slug}`,
  type: "product" as const,
  title: `${p.name} — Desi Era`,
  description: p.description.slice(0, 155),
  productName: p.name,
  collectionName: CATEGORY_LABEL[p.category] ?? p.category,
  price: p.price,
  imageUrl: p.images[0],
}));

export const seoRegistry: SeoRegistryEntry[] = [...STATIC_ENTRIES, ...PRODUCT_ENTRIES];

export function registryEntry(path: string): SeoRegistryEntry | undefined {
  return seoRegistry.find((entry) => entry.path === path);
}

/** Product paths only exist for current catalog slugs. */
export function isKnownPath(path: string): boolean {
  return registryEntry(path) !== undefined;
}

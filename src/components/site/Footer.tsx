import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Instagram } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";

export const INSTAGRAM_URL = "https://www.instagram.com/desiera.shop/";
export const WHATSAPP_URL = "https://wa.me/917062623864";

export function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      <path d="M9.5 9.2c.2-.4.4-.4.6-.4h.5c.2 0 .4.1.5.4l.6 1.4c.1.2.1.4 0 .6l-.4.5c-.1.1-.2.3-.1.5.4.8 1.1 1.5 1.9 1.9.2.1.4 0 .5-.1l.5-.4c.2-.1.4-.1.6 0l1.4.6c.3.1.4.3.4.5v.5c0 .2 0 .4-.4.6-.5.3-1.4.4-2.5 0-1.6-.6-3.2-2.2-3.8-3.8-.4-1.1-.3-2 0-2.5z" />
    </svg>
  );
}

const shopLinks = [
  { label: "New Arrivals", to: "/new-arrivals" as const },
  { label: "Kurtis", to: "/kurtis" as const },
  { label: "Kurtas", to: "/kurtas" as const },
  { label: "Kurta Sets", to: "/kurta-sets" as const },
  { label: "Co-ord Sets", to: "/co-ord-sets" as const },
  { label: "Sale", to: "/sale" as const },
];

const helpLinks = [
  { label: "Contact", to: "/contact" as const },
  { label: "Shipping & Delivery", to: "/shipping" as const },
  { label: "Returns & Exchange", to: "/returns" as const },
  { label: "FAQ", to: "/faq" as const },
  { label: "Blog", to: "/blog" as const },
  { label: "Privacy Policy", to: "/privacy" as const },
  { label: "Terms & Conditions", to: "/terms" as const },
];

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  return (
    <section className="bg-secondary">
      <div className="mx-auto max-w-2xl px-4 py-20 text-center md:py-24">
        <p className="eyebrow">The Desi Era Letter</p>
        <h2 className="mt-4 text-3xl md:text-4xl">
          New arrivals, first look
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">
          Occasional notes on new pieces and styling. No noise.
        </p>
        <form
          className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.trim()) return;
            setSubscribed(true);
            setEmail("");
            toast.success("You're on the list", {
              description: "We'll send occasional notes on new arrivals and styling.",
            });
          }}
        >
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            aria-label="Email address"
            className="h-12 bg-background"
          />
          <Button type="submit" size="lg" className="h-12 shrink-0">
            {subscribed ? "Subscribed" : "Sign up"}
          </Button>
        </form>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 md:grid-cols-2 md:px-8 lg:grid-cols-4">
        <div>
          <Logo size="lg" fullArtwork />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Desi Era — contemporary Indian ethnicwear designed for everyday
            wear. Kurtis, kurtas and sets made to be styled your way.
          </p>
          <div className="mt-6 flex items-center gap-4">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Desi Era on Instagram (@desiera.shop)"
              title="@desiera.shop on Instagram"
              className="text-muted-foreground transition-colors hover:text-accent"
            >
              <Instagram className="size-5" strokeWidth={1.4} />
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with Desi Era on WhatsApp (+91 70626 23864)"
              title="WhatsApp +91 70626 23864"
              className="text-muted-foreground transition-colors hover:text-accent"
            >
              <WhatsAppIcon className="size-5" />
            </a>
          </div>
        </div>

        <nav aria-label="Shop">
          <h2 className="eyebrow">Shop</h2>
          <ul className="mt-5 space-y-3 text-sm">
            {shopLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="text-muted-foreground transition-colors hover:text-foreground">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Help">
          <h2 className="eyebrow">Help</h2>
          <ul className="mt-5 space-y-3 text-sm">
            {helpLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="text-muted-foreground transition-colors hover:text-foreground">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="eyebrow">Brand</h2>
          <ul className="mt-5 space-y-3 text-sm">
            <li>
              <Link to="/about" className="text-muted-foreground transition-colors hover:text-foreground">
                About Desi Era
              </Link>
            </li>
            <li>
              <Link to="/shop" className="text-muted-foreground transition-colors hover:text-foreground">
                All Products
              </Link>
            </li>
            <li>
              <Link to="/wishlist" className="text-muted-foreground transition-colors hover:text-foreground">
                Wishlist
              </Link>
            </li>
          </ul>
          <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
            Free shipping across India. Cash on Delivery available on eligible
            pincodes.
          </p>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between md:px-8">
          <p>© {new Date().getFullYear()} Desi Era. All rights reserved.</p>
          <p>Made in India</p>
        </div>
      </div>
    </footer>
  );
}

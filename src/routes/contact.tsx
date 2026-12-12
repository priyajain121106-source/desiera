import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Clock, Instagram, Mail } from "lucide-react";
import { toast } from "sonner";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { INSTAGRAM_URL, WHATSAPP_URL, WhatsAppIcon } from "@/components/site/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { seoRoute } from "@/lib/seo-route";

export const Route = createFileRoute("/contact")({
  ...seoRoute("/contact"),
  component: ContactPage,
});

function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:py-16">
      <Breadcrumbs items={[{ label: "Contact" }]} />
      <h1 className="mt-4 text-4xl md:text-5xl">Contact Us</h1>
      <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
        We reply to most messages within two business days. For order queries,
        include your order number.
      </p>

      <div className="mt-12 grid gap-12 md:grid-cols-[1fr_1.3fr]">
        <div className="space-y-8 text-sm">
          <div className="border-t border-border pt-5">
            <Mail className="size-4 text-accent" strokeWidth={1.4} />
            <h2 className="mt-3 text-lg">Email</h2>
            <p className="mt-1 text-muted-foreground">
              <a
                href="mailto:priyajain121106@gmail.com"
                className="transition-colors hover:text-foreground hover:underline"
              >
                priyajain121106@gmail.com
              </a>
            </p>
          </div>
          <div className="border-t border-border pt-5">
            <WhatsAppIcon className="size-4 text-accent" />
            <h2 className="mt-3 text-lg">WhatsApp &amp; Phone</h2>
            <p className="mt-1 text-muted-foreground">
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-foreground hover:underline"
              >
                +91 70626 23864
              </a>
            </p>
          </div>
          <div className="border-t border-border pt-5">
            <Instagram className="size-4 text-accent" strokeWidth={1.4} />
            <h2 className="mt-3 text-lg">Instagram</h2>
            <p className="mt-1 text-muted-foreground">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-foreground hover:underline"
              >
                @desiera.shop
              </a>
            </p>
          </div>
          <div className="border-t border-border pt-5">
            <Clock className="size-4 text-accent" strokeWidth={1.4} />
            <h2 className="mt-3 text-lg">Hours</h2>
            <p className="mt-1 text-muted-foreground">Mon–Sat, 10am – 6pm IST.</p>
          </div>
        </div>

        <form
          className="space-y-5 border border-border bg-secondary p-6 md:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
            toast.success("Message noted", {
              description: "This demo form isn't connected to a mailbox yet.",
            });
          }}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="name" className="text-xs uppercase tracking-[0.14em]">
                Name
              </Label>
              <Input id="name" required className="mt-2 h-11 bg-background" />
            </div>
            <div>
              <Label htmlFor="cemail" className="text-xs uppercase tracking-[0.14em]">
                Email
              </Label>
              <Input id="cemail" type="email" required className="mt-2 h-11 bg-background" />
            </div>
          </div>
          <div>
            <Label htmlFor="order" className="text-xs uppercase tracking-[0.14em]">
              Order number (optional)
            </Label>
            <Input id="order" className="mt-2 h-11 bg-background" />
          </div>
          <div>
            <Label htmlFor="message" className="text-xs uppercase tracking-[0.14em]">
              Message
            </Label>
            <Textarea id="message" rows={6} required className="mt-2 bg-background" />
          </div>
          <Button type="submit" size="lg" className="h-12 w-full">
            Send message
          </Button>
          {sent ? (
            <p className="text-xs text-muted-foreground">
              Thanks — your message has been received.
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
